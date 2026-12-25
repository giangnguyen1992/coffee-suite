import { expect, test } from '@playwright/test';
import { passwortAbsenden } from './passwort';

test('Giang wählt im Stand „Leer“ eine Figur, die danach für Helena gesperrt ist', async ({
	page
}) => {
	const auswahl = page.getByRole('dialog');
	const start = page.getByRole('link', { name: 'Start' });

	await page.goto('/testpult');
	await passwortAbsenden(page);
	await expect(async () => {
		await page.getByRole('button', { name: 'Leer' }).click();
		await expect(page.getByText('„Leer“ ist geladen.')).toBeVisible({ timeout: 1000 });
	}).toPass();
	await start.click();

	await page.getByRole('button', { name: 'Giang' }).click();
	await auswahl.getByRole('button', { name: 'Mokkakanne' }).click();
	await expect(page.getByRole('heading', { name: 'Was gibt’s, Giang?' })).toBeVisible();
	await expect(auswahl).toBeHidden();

	await page.reload();
	await start.click();
	await expect(page.getByRole('link', { name: 'Giang' })).toBeVisible();

	await expect(async () => {
		await page.getByRole('button', { name: 'Helena' }).click();
		await expect(auswahl).toBeVisible({ timeout: 1000 });
	}).toPass();
	await expect(auswahl.getByRole('button', { name: 'Mokkakanne, gehört Giang' })).toBeDisabled();
	await expect(auswahl.getByRole('button', { name: 'Keks' })).toBeEnabled();
});
