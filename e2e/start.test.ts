import { expect, test } from '@playwright/test';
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
