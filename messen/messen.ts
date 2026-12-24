import { chromium, type Browser, type Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PASSWORT, passwortAbsenden } from '../e2e/passwort.ts';
import { freienPortVerlangen, portLesen } from '../src/lib/server/umgebung.ts';
import { DURCHGAENGE, GRENZWERTE, type Grenzwert } from './messpunkte.ts';

const DROSSELUNG = 6;

const port = portLesen('MESSEN_PORT', 4373);
const adresse = `http://localhost:${port}`;
await freienPortVerlangen(port);
const browser = await chromium.launch({ channel: 'chrome' });

const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-messen-'));
const server = spawn(process.execPath, ['.svelte-kit/messen'], {
	stdio: ['ignore', 'ignore', 'inherit'],
	env: {
		PORT: String(port),
		ORIGIN: adresse,
		DATENBANK_PFAD: join(ordner, 'bohnzo.sqlite'),
		HAUSHALTSPASSWORT: PASSWORT,
		COOKIE_SCHLUESSEL: 'ein-erfundener-Schluessel-nur-zum-Messen',
		MCP_SCHLUESSEL: 'ein-erfundener-MCP-Schluessel-nur-zum-Messen'
	}
});
try {
	await serverAbwarten();
	const zugang = await regalLaden(browser);
	for (const grenzwert of GRENZWERTE) {
		const gemessen: { wert: number; gemessenAn: string }[] = [];
		for (const { gemessenAn, messen } of grenzwert.stellen) {
			gemessen.push({ gemessenAn, wert: await mittlererWert(browser, zugang, messen) });
		}
		if (!beurteilen(grenzwert, gemessen)) process.exitCode = 1;
	}
} finally {
	server.kill();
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

async function regalLaden(browser: Browser) {
	const kontext = await browser.newContext({ baseURL: adresse });
	const page = await kontext.newPage();
	await page.goto('/testpult');
	await passwortAbsenden(page);
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: 'Volles Regal' }).click();
	await page.getByText('„Volles Regal“ ist geladen.').waitFor();
	const zugang = await kontext.storageState();
	await kontext.close();
	return zugang;
}

async function mittlererWert(
	browser: Browser,
	storageState: Awaited<ReturnType<typeof regalLaden>>,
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
