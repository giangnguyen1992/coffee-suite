import { expect, test } from '@playwright/test';
import { passwortAbsenden } from './passwort';

test('die App startet mit frischer Datenbank und zeigt „Bohnzo“', async ({ page, request }) => {
	await page.goto('/');
	await passwortAbsenden(page);
	await expect(page.getByRole('heading', { name: 'Bohnzo' })).toBeVisible();

	const antwort = await request.get('/healthz');
	expect(antwort.status()).toBe(200);
});
