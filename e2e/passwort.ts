import type { Page } from '@playwright/test';

export const PASSWORT = 'Erfundener Bohnenkaffee';

export async function passwortAbsenden(page: Page, passwort = PASSWORT) {
	await page.getByLabel('Haushaltspasswort').fill(passwort);
	await page.getByRole('button', { name: 'Aufmachen' }).click();
}
