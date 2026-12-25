import { chromium, type Browser, type Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PASSWORT, passwortAbsenden } from '../e2e/passwort.ts';
import { freienPortVerlangen, portLesen } from '../src/lib/server/umgebung.ts';
import {
	DURCHGAENGE,
	GRENZWERTE,
	STAENDE,
	VOLLES_REGAL,
	type Grenzwert,
	type Stand,
	type Stelle
} from './messpunkte.ts';

const DROSSELUNG = 6;

const port = portLesen('MESSEN_PORT', 4373);
const adresse = `http://localhost:${port}`;
const fellowHost = `http://localhost:${port + 1}`;
await freienPortVerlangen(port);
await freienPortVerlangen(port + 1);
const browser = await chromium.launch({ channel: 'chrome' });

const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-messen-'));
const fellow = spawn(process.execPath, ['src/simulierte-fellow/starten.ts'], {
	stdio: ['ignore', 'ignore', 'inherit'],
	env: { FELLOW_HOST: fellowHost }
});
const server = spawn(process.execPath, ['.svelte-kit/messen'], {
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
	await serverAbwarten();
	const werte = new Map<Stelle, number>();
	for (const stand of STAENDE) {
		const zugang = await standLaden(browser, stand);
		for (const stelle of GRENZWERTE.flatMap(({ stellen }) => stellen)) {
			if ((stelle.stand ?? VOLLES_REGAL) !== stand) continue;
			werte.set(stelle, await mittlererWert(browser, zugang, stelle.messen));
		}
	}
	for (const grenzwert of GRENZWERTE) {
		const gemessen = grenzwert.stellen.map((stelle) => ({
			gemessenAn: stelle.gemessenAn,
			wert: werte.get(stelle) ?? NaN
		}));
		if (!beurteilen(grenzwert, gemessen)) process.exitCode = 1;
	}
} finally {
	server.kill();
	fellow.kill();
	await browser.close();
	rmSync(ordner, { recursive: true, force: true });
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
