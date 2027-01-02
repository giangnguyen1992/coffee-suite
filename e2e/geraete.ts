import { expect, webkit, type APIRequestContext, type Browser, type Page } from '@playwright/test';
import { passwortAbsenden } from './passwort';

const GERAET = '/v2/solo/devices/FS_SIMULIERT';

// Der erste Tropfen fällt 23,6 s nach Beginn der Aufnahme, bis dahin steht nur die leere Tasse da.
const ECHTER_SHOT = { kurve: 'shot-2026-12-24T09-19-27', leereTasseMs: 19_000 };

export const AKTIV = { name: 'G Milchgetraenk ist aktiv' };

export async function geraetFreischalten(browser: Browser): Promise<Page> {
	const kontext = await browser.newContext();
	const page = await kontext.newPage();
	await page.goto('/testpult');
	await passwortAbsenden(page);
	await page.waitForURL('/testpult');
	return page;
}

export async function handyInWebkit(freigeschaltet: Page): Promise<Page> {
	const cookies = await freigeschaltet.context().cookies();
	const safari = await webkit.launch();
	const handy = await safari.newContext({
		baseURL: new URL(freigeschaltet.url()).origin,
		viewport: { width: 390, height: 844 },
		hasTouch: true,
		isMobile: true
	});
	await handy.addCookies(cookies.map((cookie) => ({ ...cookie, secure: false })));
	return handy.newPage();
}

export async function neuePackungLaden(page: Page): Promise<void> {
	await beispielstandLaden(page, 'Neue Packung');
}

export async function beispielstandLaden(page: Page, name: string): Promise<void> {
	const geladen = page.getByText(`„${name}“ ist geladen.`);
	await expect(async () => {
		await page.getByRole('button', { name }).click();
		const laedt = page.getByText(`„${name}“ lädt …`);
		await expect(laedt.or(geladen)).toBeVisible({ timeout: 1000 });
	}).toPass();
	await expect(geladen).toBeVisible({ timeout: 15_000 });
}

export async function giangsMilchgetraenkAntippen(page: Page): Promise<void> {
	await page.goto('/');
	await milchgetraenkFuerGiangAntippen(page);
}

export async function milchgetraenkFuerGiangAntippen(page: Page): Promise<void> {
	await page.getByRole('link', { name: 'Giang' }).click();
	await expect(async () => {
		await page.getByRole('button', { name: 'Milchgetränk' }).click({ timeout: 1000 });
		await expect(page.getByText('Rezept hüpft auf die Maschine')).toBeVisible({ timeout: 1000 });
	}).toPass();
	await expect(page.getByRole('heading', AKTIV)).toBeVisible({ timeout: 15_000 });
}

export async function kurveAbspielen(page: Page, kurve: string): Promise<void> {
	await page.goto('/testpult', { waitUntil: 'networkidle' });
	await page.getByLabel('Kurve').selectOption(kurve);
	await page.getByRole('button', { name: 'Abspielen' }).click();
}

export async function echtenShotAbspielen(page: Page): Promise<void> {
	await page.clock.install();
	await kurveAbspielen(page, ECHTER_SHOT.kurve);
}

// Ab dem ersten Tropfen läuft die Uhr der Seite wieder echt: Der Server rechnet von jetzt an zurück,
// wann er fiel, und die Bestellung muss davor liegen.
export async function leereTasseUeberspringen(page: Page): Promise<void> {
	await page.clock.fastForward(ECHTER_SHOT.leereTasseMs);
}

export async function temperaturAufDerFellow(
	request: APIRequestContext,
	baseURL: string | undefined
): Promise<number | undefined> {
	const fellow = new URL('/', baseURL);
	fellow.port = String(Number(fellow.port) + 1);
	const login = await request.post(new URL('/v1/auth/login', fellow).href, {
		data: { email: 'erfunden@example.invalid', password: 'erfunden' }
	});
	const { accessToken } = await login.json();
	const headers = { authorization: `Bearer ${accessToken}` };
	const lesen = async (pfad: string) =>
		(await request.get(new URL(pfad, fellow).href, { headers })).json();
	const { activeProfileId } = await lesen(GERAET);
	const profile: { id: string; temperature: number }[] = await lesen(`${GERAET}/profiles`);
	return profile.find(({ id }) => id === activeProfileId)?.temperature;
}

export async function zurueckkehren(page: Page): Promise<void> {
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}

export function fehlerSammeln(page: Page): string[] {
	const fehler: string[] = [];
	page.on('pageerror', ({ message }) => fehler.push(message));
	page.on('console', (meldung) => {
		if (meldung.type() === 'error') fehler.push(meldung.text());
	});
	page.on('request', (anfrage) => {
		if (adresseVon('browserfehler').test(anfrage.url())) fehler.push(anfrage.postData() ?? '');
	});
	return fehler;
}

export function adresseVon(abfrage: string): RegExp {
	return new RegExp(`/_app/remote/\\w+/${abfrage}\\b`);
}
