import { expect, test } from '@playwright/test';
import { passwortAbsenden } from './passwort';

test('ein Link auf eine Unterseite führt nach dem Passwort genau dorthin', async ({ page }) => {
	const link = '/bohnen/7?von=claude';
	const passwortfeld = page.getByLabel('Haushaltspasswort');

	await page.goto(link);
	await expect(passwortfeld).toBeVisible();

	await passwortAbsenden(page, 'Kräutertee');
	await expect(page.getByText('Das war es nicht. Versuch es noch einmal.')).toBeVisible();

	await passwortAbsenden(page);
	await expect(page).toHaveURL(link);
	await expect(passwortfeld).toBeHidden();

	await page.goto('/');
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
});
