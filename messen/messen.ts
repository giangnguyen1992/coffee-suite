import { chromium, type Browser, type Page } from '@playwright/test';
import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { PASSWORT, passwortAbsenden } from '../e2e/passwort.ts';
import { envDateiLaden, freienPortVerlangen, portLesen } from '../src/lib/server/environment.ts';
import { stellenWaehlen } from './auswahl.ts';
import {
	DURCHGAENGE,
	GRENZWERTE,
	STAENDE,
	VOLLES_REGAL,
	type Grenzwert,
	type Stand,
	type Stelle
} from './messpunkte.ts';
import { SPERRPORT, sperreNehmen } from './sperre.ts';

const DROSSELUNG = 6;

envDateiLaden();
const port = portLesen('MESSEN_PORT', 4373);
const adresse = `http://localhost:${port}`;
const fellowHost = `http://localhost:${port + 1}`;
if ([port, port + 1].includes(SPERRPORT)) {
	throw new Error(`MESSEN_PORT darf nicht ${port} sein, Port ${SPERRPORT} gehört der Sperre`);
}
const argumente = process.argv.slice(2);
const gewaehlt = stellenWaehlen(GRENZWERTE, argumente);

await sperreNehmen({ ordner: process.cwd(), port }, (zeile) => console.log(zeile));
const abbruch = new AbortController();
const abgebrochen = once(abbruch.signal, 'abort');
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => abbruch.abort());

await bauen();
await freienPortVerlangen(port);
await freienPortVerlangen(port + 1);
const browser = await chromium.launch({
	channel: 'chrome',
	handleSIGINT: false,
	handleSIGTERM: false,
	handleSIGHUP: false
});

const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-messen-'));
const fellow = spawn(process.execPath, ['src/simulierte-fellow/starten.ts'], {
	detached: true,
	stdio: ['ignore', 'ignore', 'inherit'],
	env: { FELLOW_HOST: fellowHost }
});
const server = spawn(process.execPath, ['.svelte-kit/messen'], {
	detached: true,
	stdio: ['ignore', 'ignore', 'inherit'],
	env: {
		PORT: String(port),
		ORIGIN: adresse,
		DATENBANK_PFAD: join(ordner, 'bohnzo.sqlite'),
		HAUSHALTSPASSWORT: PASSWORT,
		COOKIE_SCHLUESSEL: 'ein-erfundener-Schluessel-nur-zum-Messen',
		MCP_SCHLUESSEL: 'ein-erfundener-MCP-Schluessel-nur-zum-Messen',
		FELLOW_HOST: fellowHost,
		FELLOW_EMAIL: 'erfunden@example.invalid',
		FELLOW_PASSWORT: 'erfunden'
	}
});
try {
	await Promise.race([abgebrochen, messen()]);
} finally {
	await Promise.all([gruppeBeenden(server), gruppeBeenden(fellow), browser.close()]);
	rmSync(ordner, { recursive: true, force: true });
}
if (abbruch.signal.aborted) process.exit(1);

async function bauen() {
	const build = spawn(
		'node_modules/.bin/vp',
		['build', '--mode', 'messen', '--logLevel', 'error'],
		{ detached: true, stdio: ['ignore', 'inherit', 'inherit'] }
	);
	await Promise.race([abgebrochen, once(build, 'exit')]);
	await gruppeBeenden(build);
	if (abbruch.signal.aborted) process.exit(1);
	if (build.exitCode !== 0) throw new Error('Der Build ist gescheitert');
}

async function gruppeBeenden({ pid }: ChildProcess) {
	while (pid !== undefined && gruppeAbschiessen(pid)) await pause(20);
}

function gruppeAbschiessen(pid: number): boolean {
	try {
		return process.kill(-pid, 'SIGKILL');
	} catch {
		return false;
	}
}

async function messen() {
	await serverAbwarten();
	const stellen = gewaehlt.flatMap(({ stellen }) => stellen);
	const werte = new Map<Stelle, number>();
	for (const stand of STAENDE) {
		const hier = stellen.filter((stelle) => (stelle.stand ?? VOLLES_REGAL) === stand);
		if (hier.length === 0) continue;
		const zugang = await standLaden(browser, stand);
		for (const stelle of hier) {
			werte.set(stelle, await mittlererWert(browser, zugang, stelle.messen));
		}
	}
	for (const grenzwert of gewaehlt) {
		const gemessen = grenzwert.stellen.map((stelle) => ({
			gemessenAn: stelle.gemessenAn,
			wert: werte.get(stelle) ?? NaN
		}));
		if (!beurteilen(grenzwert, gemessen)) process.exitCode = 1;
	}
	if (argumente.length > 0) {
		const alle = GRENZWERTE.flatMap(({ stellen }) => stellen).length;
		console.log(`${stellen.length} von ${alle} Stellen gemessen`);
	}
}

async function serverAbwarten() {
	for (let versuch = 0; versuch < 100; versuch++) {
		if (server.exitCode !== null) throw new Error('Der Server ist nicht gestartet');
		const antwort = await fetch(`${adresse}/healthz`).catch(() => undefined);
		if (antwort?.ok) return;
		await new Promise((weiter) => setTimeout(weiter, 100));
	}
	throw new Error('Der Server antwortet nicht');
}

async function standLaden(browser: Browser, stand: Stand) {
	const kontext = await browser.newContext({ baseURL: adresse });
	const page = await kontext.newPage();
	await page.goto('/testpult');
	await passwortAbsenden(page);
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: stand }).click();
	await page.getByText(`„${stand}“ ist geladen.`).waitFor();
	const zugang = await kontext.storageState();
	await kontext.close();
	return zugang;
}

async function mittlererWert(
	browser: Browser,
	storageState: Awaited<ReturnType<typeof standLaden>>,
	messen: (page: Page) => Promise<number>
) {
	const werte: number[] = [];
	for (let durchgang = 0; durchgang < DURCHGAENGE; durchgang++) {
		const kontext = await browser.newContext({
			baseURL: adresse,
			storageState,
			hasTouch: true,
			viewport: { width: 1180, height: 820 }
		});
		const page = await kontext.newPage();
		const cdp = await kontext.newCDPSession(page);
		await cdp.send('Emulation.setCPUThrottlingRate', { rate: DROSSELUNG });
		werte.push(await messen(page));
		await kontext.close();
	}
	return werte.sort((a, b) => a - b)[Math.floor(DURCHGAENGE / 2)] ?? NaN;
}

function beurteilen(
	{ name, grenze, einheit }: Grenzwert,
	gemessen: { wert: number; gemessenAn: string }[]
): boolean {
	const istObergrenze = 'hoechstens' in grenze;
	gemessen.sort((a, b) => (istObergrenze ? b.wert - a.wert : a.wert - b.wert));
	const wert = gemessen[0]?.wert ?? NaN;
	const haelt = istObergrenze ? wert <= grenze.hoechstens : wert >= grenze.mindestens;

	const zahl = (wert: number) => wert.toLocaleString('de-DE', { maximumFractionDigits: 3 });
	const erlaubt = istObergrenze
		? `höchstens ${zahl(grenze.hoechstens)}`
		: `mindestens ${zahl(grenze.mindestens)}`;
	console.log(`${haelt ? 'gehalten' : 'GERISSEN'}  ${name}: ${zahl(wert)} ${einheit}, ${erlaubt}`);
	for (const stelle of gemessen) {
		console.log(`            ${zahl(stelle.wert)} ${einheit}  ${stelle.gemessenAn}`);
	}
	return haelt;
}
