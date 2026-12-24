import { expect, test, type Browser } from '@playwright/test';
import { MCP_SCHLUESSEL, passwortAbsenden } from './passwort';

test('ohne Passwort ist nichts zu sehen, danach führt der Link direkt zur Bohnenkarte', async ({
	browser,
	page
}) => {
	const karte = await nordlichtEinrichten(browser);
	const link = `${karte}?von=claude`;
	const passwortfeld = page.getByLabel('Haushaltspasswort');

	await page.goto(link);
	await expect(passwortfeld).toBeVisible();
	expect(await page.content()).not.toContain('Nordlicht');

	const accept = 'image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8';
	const schluessel: Record<string, string>[] = [{}, { authorization: `Bearer ${MCP_SCHLUESSEL}` }];
	for (const weitere of schluessel) {
		const gesperrt = await page.request.get(`${karte}/bild`, { headers: { accept, ...weitere } });
		expect(gesperrt.status()).toBe(401);
		expect(await gesperrt.body()).toHaveLength(0);
	}

	await passwortAbsenden(page, 'Kräutertee');
	await expect(page.getByText('Das war es nicht. Versuch es noch einmal.')).toBeVisible();

	const bild = page.waitForResponse((antwort) => antwort.url().includes(`${karte}/bild`));
	await passwortAbsenden(page);
	await expect(page).toHaveURL(link);
	await expect(page.getByRole('heading', { name: 'Nordlicht ist offen' })).toBeVisible();
	expect((await bild).status()).toBe(200);
	await expect(passwortfeld).toBeHidden();

	await page.goto('/');
	await expect(page).toHaveURL('/');
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
});

async function nordlichtEinrichten(browser: Browser): Promise<string> {
	const freigeschaltet = await browser.newPage();
	await freigeschaltet.goto('/testpult');
	await passwortAbsenden(freigeschaltet);
	await expect(async () => {
		await freigeschaltet.getByRole('button', { name: 'Volles Regal' }).click();
		await expect(freigeschaltet.getByText('„Volles Regal“ ist geladen.')).toBeVisible({
			timeout: 1000
		});
	}).toPass();
	await freigeschaltet.goto('/bohnen');
	const foto = await freigeschaltet
		.getByRole('button', { name: 'Nordlicht' })
		.locator('img')
		.getAttribute('src');
	await freigeschaltet.close();
	return foto?.replace(/\/bild\?.*/, '') ?? '';
}
