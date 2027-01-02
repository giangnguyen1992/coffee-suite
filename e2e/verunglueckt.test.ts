import { expect, test } from '@playwright/test';
import {
	AKTIV,
	beispielstandLaden,
	echtenShotAbspielen,
	geraetFreischalten,
	leereTasseUeberspringen
} from './geraete';

test('Giang markiert den Shot auf der Tafel als verunglückt, und „Nochmal“ bringt dasselbe Rezept auf die Maschine', async ({
	browser
}) => {
	test.setTimeout(120_000);
	const page = await geraetFreischalten(browser);
	await beispielstandLaden(page, 'Duelle');
	await page.goto('/', { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: 'Giang' }).click();
	await page.getByRole('button', { name: 'Milchgetränk' }).click();
	await page.getByRole('button', { name: 'Weiß nicht mehr' }).click();
	await expect(page.getByRole('heading', AKTIV)).toBeVisible({ timeout: 15_000 });

	await echtenShotAbspielen(page);
	await page.getByRole('link', { name: 'Zum Start' }).click();
	await expect(page.getByRole('link', AKTIV)).toBeVisible();
	await leereTasseUeberspringen(page);
	await page
		.getByRole('dialog')
		.getByRole('button', { name: 'Verunglückt' })
		.click({ timeout: 80_000 });

	await expect(page.getByRole('heading', { name: 'Der ging schief' })).toBeVisible();
	await page.getByRole('button', { name: 'Nochmal' }).click();
	await expect(page.getByRole('heading', AKTIV)).toBeVisible({ timeout: 15_000 });
	await expect(page.getByText('Neu zum Probieren: 4 g weniger in die Tasse')).toBeVisible();

	await page.goto('/verlauf');
	await expect(
		page.getByRole('link', { name: /Milchgetränk.*35,6 g in 11,8 s Verunglückt/ })
	).toBeVisible();
});
