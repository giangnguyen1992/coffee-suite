import { expect, test } from '@playwright/test';

test('die App startet mit frischer Datenbank und zeigt „Bohnzo“', async ({ page, request }) => {
	await page.goto('/');
	await expect(page.getByRole('heading', { name: 'Bohnzo' })).toBeVisible();

	const antwort = await request.get('/healthz');
	expect(antwort.status()).toBe(200);
});
