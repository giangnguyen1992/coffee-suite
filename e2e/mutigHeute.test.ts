import { expect, test } from '@playwright/test';
import {
	AKTIV,
	beispielstandLaden,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	temperaturAufDerFellow
} from './geraete';

test('„Probieren“ überträgt das mutige Milchgetränk, „Doch normal“ und der nächste Kaffee bringen das normale zurück', async ({
	browser,
	baseURL,
	request
}) => {
	test.setTimeout(120_000);
	const [normale, mutige] = [94, 93];
	const aufDerFellow = () => temperaturAufDerFellow(request, baseURL);
	const page = await geraetFreischalten(browser);
	await beispielstandLaden(page, 'Mutig heute');
	await giangsMilchgetraenkAntippen(page);
	const probieren = page.getByRole('button', { name: 'Probieren' });
	const mutigAktiv = page.getByText('Mutig heute: 1 g weniger Kaffee');
	await expect(page.getByRole('heading', { name: 'Mutig heute?' })).toBeVisible();
	expect(await aufDerFellow()).toBe(normale);

	await probieren.click();
	await expect(mutigAktiv).toBeVisible({ timeout: 15_000 });
	await expect(page.getByRole('main')).toContainText(
		/Mahlgrad\s*22\s*von Claude\s*Kaffee rein\s*17/
	);
	expect(await aufDerFellow()).toBe(mutige);
	await page.getByRole('button', { name: 'Doch normal' }).click();
	await expect(probieren).toBeVisible({ timeout: 15_000 });
	expect(await aufDerFellow()).toBe(normale);

	await probieren.click();
	await expect(mutigAktiv).toBeVisible({ timeout: 15_000 });
	expect(await aufDerFellow()).toBe(mutige);
	await giangsMilchgetraenkAntippen(page);
	await expect(page.getByRole('heading', AKTIV)).toBeVisible();
	await expect(mutigAktiv).toBeHidden();
	expect(await aufDerFellow()).toBe(normale);

	for (const gewinntVorher of [false, true]) {
		await page.goto('/testpult', { waitUntil: 'networkidle' });
		await beispielstandLaden(page, 'Mutig heute');
		await page.goto('/', { waitUntil: 'networkidle' });
		await page.getByRole('link', { name: 'Helena' }).click();
		await page.getByRole('button', { name: 'Milchgetränk' }).click();
		if (gewinntVorher) {
			await page.getByRole('button', { name: 'Der Neue' }).click();
			await expect(page.getByRole('heading', { name: 'Neuer Bester!' })).toBeVisible();
			await page.getByRole('button', { name: 'Antwort ändern' }).click();
		}
		const frage = page.getByRole('heading', { name: 'Welches Milchgetränk war besser?' });
		await expect(frage).toBeVisible();
		await page.getByRole('button', { name: 'Verunglückt' }).click();
		const helenas = page.getByRole('heading', { name: 'H Milchgetraenk ist aktiv' });
		await expect(helenas).toBeVisible({ timeout: 15_000 });
		expect(await aufDerFellow()).toBe(normale);
		await expect(page.getByRole('heading', { name: 'Mutig heute?' })).toBeVisible();
	}
});
