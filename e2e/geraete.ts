import { expect, type Browser, type Page } from '@playwright/test';
import { passwortAbsenden } from './passwort';

export const AKTIV = { name: 'G Flat White ist aktiv' };

export async function geraetFreischalten(browser: Browser): Promise<Page> {
	const kontext = await browser.newContext();
	const page = await kontext.newPage();
	await page.goto('/testpult');
	await passwortAbsenden(page);
	await page.waitForURL('/testpult');
	return page;
}

export async function neuePackungLaden(page: Page): Promise<void> {
	await beispielstandLaden(page, 'Neue Packung');
}

export async function beispielstandLaden(page: Page, name: string): Promise<void> {
	await expect(async () => {
		await page.getByRole('button', { name }).click();
		await expect(page.getByText(`„${name}“ ist geladen.`)).toBeVisible({ timeout: 1000 });
	}).toPass();
}

export async function giangsFlatWhiteAntippen(page: Page): Promise<void> {
	await page.goto('/');
	await flatWhiteFuerGiangAntippen(page);
}

export async function flatWhiteFuerGiangAntippen(page: Page): Promise<void> {
	await page.getByRole('link', { name: 'Giang' }).click();
	await expect(async () => {
		await page.getByRole('button', { name: 'Flat White' }).click({ timeout: 1000 });
		await expect(page.getByText('Rezept hüpft auf die Maschine')).toBeVisible({ timeout: 1000 });
	}).toPass();
	await expect(page.getByRole('heading', AKTIV)).toBeVisible({ timeout: 15_000 });
}

export async function zurueckkehren(page: Page): Promise<void> {
	await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
}
