import { expect, test } from '@playwright/test';
import {
	AKTIV,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	neuePackungLaden
} from './geraete';

test('fällt das Netz mitten im Shot aus, kommt er genau einmal an', async ({ browser }) => {
	test.setTimeout(120_000);
	const page = await geraetFreischalten(browser);
	await neuePackungLaden(page);
	await giangsMilchgetraenkAntippen(page);
	await page.goto('/testpult', { waitUntil: 'networkidle' });
	await page.getByLabel('Kurve').selectOption('shot-2026-12-24T09-19-27');
	await page.getByRole('button', { name: 'Abspielen' }).click();
	await page.getByRole('link', { name: 'Zum Start' }).click();
	await expect(page.getByRole('link', AKTIV)).toBeVisible();

	const shot = page.getByRole('dialog');
	await expect(shot).toContainText('Ziel 32,4 g', { timeout: 40_000 });
	await page.context().setOffline(true);
	await expect(shot.getByRole('heading', { name: 'Geschafft!' })).toBeVisible({ timeout: 25_000 });
	await expect(shot).toContainText('Gespeichert auf diesem Gerät, wird nachgereicht', {
		timeout: 25_000
	});
	await shot.getByRole('button', { name: 'Alles klar' }).click();
	await expect(page.getByRole('heading', { name: 'Keine Verbindung' })).toBeVisible();
	await expect(page.getByText('1 Shot wartet auf diesem Gerät')).toBeVisible();

	const speichernAntwortet = Promise.withResolvers<void>();
	await page.route('**/shotFertig', async (route) => {
		await speichernAntwortet.promise;
		await route.continue().catch(() => undefined);
	});
	const unbeantwortet = page.waitForRequest('**/shotFertig');
	await page.context().setOffline(false);
	await unbeantwortet;
	const nochmal = page.waitForRequest('**/shotFertig');
	await page.reload();
	await nochmal;
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
	await expect(page.getByText('Shot nachgereicht')).toBeHidden();
	speichernAntwortet.resolve();
	await expect(page.getByText('Shot nachgereicht: 35,6 g in 11,8 s')).toBeVisible();
	await expect(page.getByRole('dialog')).toBeHidden();

	await page.getByRole('link', { name: 'Verlauf' }).click();
	const heutige = page.getByRole('region', { name: 'Heute' }).getByRole('link');
	await expect(heutige).toHaveCount(1);
	await expect(heutige).toContainText('35,6 g in 11,8 s');
	await heutige.click();
	await expect(page.getByRole('slider')).toBeVisible();
});
