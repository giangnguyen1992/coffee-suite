import { expect, test, type Browser } from '@playwright/test';
import { passwortAbsenden } from './passwort';

test('zwei Geräte zeigen denselben Stand, und Helena übernimmt die Maschine von Giang', async ({
	browser
}) => {
	const a = await geraetFreischalten(browser);
	const b = await geraetFreischalten(browser);
	await expect(async () => {
		await a.getByRole('button', { name: 'Neue Packung' }).click();
		await expect(a.getByText('„Neue Packung“ ist geladen.')).toBeVisible({ timeout: 1000 });
	}).toPass();

	await a.goto('/');
	await b.goto('/', { waitUntil: 'networkidle' });
	await a.getByRole('link', { name: 'Giang' }).click();
	const aktiv = { name: 'G Flat White ist aktiv' };
	await expect(async () => {
		await a.getByRole('button', { name: 'Flat White' }).click({ timeout: 1000 });
		await expect(a.getByText('Rezept hüpft auf die Maschine')).toBeVisible({ timeout: 1000 });
	}).toPass();
	await expect(a.getByRole('heading', aktiv)).toBeVisible({ timeout: 15_000 });
	await expect(a.getByRole('main')).toContainText(/Mahlgrad\s*21\s*Kaffee rein\s*18\sg/);

	await expect(b.getByText('ist aktiv')).toBeHidden();
	await zurueckkehren(b);
	await b.getByRole('link', aktiv).click();
	await expect(b.getByRole('heading', aktiv)).toBeVisible();
	await expect(b.getByRole('main')).toContainText(/Mahlgrad\s*21\s*Kaffee rein\s*18\sg/);

	await b.getByRole('link', { name: 'Start' }).click();
	await b.getByRole('link', { name: 'Helena' }).click();
	await b.getByRole('button', { name: 'Flat White' }).click();
	const frage = b.getByRole('dialog', { name: 'Giang ist noch dran. Übernehmen?' });
	await frage.getByRole('button', { name: 'Übernehmen' }).click();
	await expect(b.getByRole('heading', { name: 'H Flat White ist aktiv' })).toBeVisible({
		timeout: 15_000
	});

	await expect(a.getByRole('heading', aktiv)).toBeVisible();
	await zurueckkehren(a);
	await expect(a.getByText('Helena ist dran')).toBeVisible();
	await expect(a.getByText(aktiv.name)).toBeHidden();
});

async function geraetFreischalten(browser: Browser) {
	const kontext = await browser.newContext();
	const page = await kontext.newPage();
	await page.goto('/testpult');
	await passwortAbsenden(page);
	await page.waitForURL('/testpult');
	return page;
}

async function zurueckkehren(page: Awaited<ReturnType<typeof geraetFreischalten>>) {
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}
