import { expect, test, type Page } from '@playwright/test';
import { beispielstandLaden, geraetFreischalten } from './geraete';

const DOSIS = /Kaffee rein\s*17\s*g/;
const DOSIS_VOM_ANFANG = /Kaffee rein\s*18\s*g/;

test('Helena ändert die Dosis und bekommt sie, danach macht sie die erste Version zur besten', async ({
	browser
}) => {
	test.setTimeout(60_000);
	const page = await geraetFreischalten(browser);
	await beispielstandLaden(page, 'Alltag');
	await page.goto('/?person=H', { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: 'Meine Rezepte' }).click();

	await page.getByRole('button', { name: 'Dosis ändern' }).click();
	await page.getByLabel('Dosis in Gramm').fill('17');
	await page.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Liegt beim nächsten Cappuccino bereit.')).toBeVisible();
	await expect(page.getByText('Neu zum Probieren, Version 3')).toBeVisible();
	await cappuccinoAntippen(page);
	await expect(page.getByText(DOSIS)).toBeVisible();
	await expect(page.getByText('Neu zum Probieren: 1,5 g weniger Kaffee')).toBeVisible();

	await page.getByRole('link', { name: 'Meine Rezepte' }).click();
	await page.getByRole('link', { name: 'Startwerte nach Röstgrad' }).click();
	await page.getByRole('button', { name: 'Zur besten machen' }).click();
	await expect(page.getByText('Ist jetzt die beste.')).toBeVisible();
	await page.getByRole('link', { name: 'Meine Rezepte' }).click();
	await cappuccinoAntippen(page);
	await expect(page.getByText(DOSIS_VOM_ANFANG)).toBeVisible();
});

async function cappuccinoAntippen(page: Page): Promise<void> {
	await page.getByRole('link', { name: 'Getränke' }).click();
	await page.getByRole('button', { name: 'Cappuccino' }).click();
	await expect(page.getByRole('heading', { name: 'H Cappuccino ist aktiv' })).toBeVisible({
		timeout: 15_000
	});
}
