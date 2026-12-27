import { expect, test } from '@playwright/test';
import { beispielstandLaden, geraetFreischalten } from './geraete';

test('in Handygröße trägt Helena einen Mahlgrad nur für ihr Rezept ein, und die Konsole bleibt ohne Fehler', async ({
	browser
}) => {
	const page = await geraetFreischalten(browser);
	await page.setViewportSize({ width: 390, height: 844 });
	await beispielstandLaden(page, 'Alltag');
	await page.goto('/', { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: 'Helena' }).click();
	await page.getByRole('button', { name: 'Milchgetränk' }).click();
	const aktiv = page.getByRole('heading', { name: 'H Milchgetraenk ist aktiv' });
	await expect(aktiv).toBeVisible({ timeout: 15_000 });
	await expect(page.getByRole('main')).toContainText(/Mahlgrad\s*16\s*Kaffee rein/);

	await page.getByRole('button', { name: 'Mahlgrad 16 ändern' }).click();
	await page.getByRole('textbox', { name: 'Mahlgrad' }).fill('22,5');
	const fehler: string[] = [];
	page.on('pageerror', ({ message }) => fehler.push(message));
	page.on('console', (meldung) => {
		if (meldung.type() === 'error') fehler.push(meldung.text());
	});
	await page.getByRole('button', { name: 'Eintragen' }).click();

	await expect(page.getByRole('main')).toContainText(/Mahlgrad\s*22,5\s*Kaffee rein/, {
		timeout: 15_000
	});
	await expect(aktiv).toBeVisible();
	expect(fehler).toEqual([]);
});
