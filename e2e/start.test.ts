import { expect, test } from '@playwright/test';
import { geraetFreischalten, neuePackungLaden } from './geraete';
import { passwortAbsenden } from './passwort';

test('die App startet mit frischer Datenbank und zeigt „Wer hat Durst?“', async ({
	page,
	request
}) => {
	await page.goto('/');
	await passwortAbsenden(page);
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();

	const antwort = await request.get('/healthz');
	expect(antwort.status()).toBe(200);
});

test('Tipp und Taste beim Laden des Starts lösen keinen Seitenfehler aus', async ({ page }) => {
	await page.goto('/verlauf');
	await passwortAbsenden(page);
	await page.waitForURL('/verlauf', { waitUntil: 'networkidle' });
	const seitenfehler: string[] = [];
	page.on('pageerror', ({ message }) => seitenfehler.push(message));

	const standAntwortet = Promise.withResolvers<void>();
	await page.route('**/stand', async (route) => {
		await standAntwortet.promise;
		await route.continue();
	});
	const unbeantwortet = page.waitForRequest('**/stand');
	await page.getByRole('link', { name: 'Start' }).click();
	await unbeantwortet;
	await page.getByRole('heading', { name: 'Verlauf' }).click();
	await page.keyboard.press('a');
	standAntwortet.resolve();

	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
	expect(seitenfehler).toEqual([]);
});

test('nach 3 Minuten ohne Tipp ruht der Start, und ein Tipp weckt ihn auf', async ({ browser }) => {
	const page = await geraetFreischalten(browser);
	await neuePackungLaden(page);
	await page.clock.install();
	await page.goto('/', { waitUntil: 'networkidle' });
	const aufwecken = page.getByRole('button', { name: 'Antippen zum Aufwecken' });

	await page.clock.fastForward('02:00');
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
	await expect(aufwecken).toBeHidden();
	await page.clock.fastForward('01:00');
	await expect(aufwecken).toBeVisible();

	await aufwecken.click();
	await expect(aufwecken).toBeHidden();
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
});
