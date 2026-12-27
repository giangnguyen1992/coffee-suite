import { expect, test, type Page } from '@playwright/test';
import { AKTIV, beispielstandLaden, geraetFreischalten, handyInWebkit } from './geraete';

const MILCH_ERSCHLAGEN = { name: 'erschlägt die Milch', exact: true };

test('Giang gewinnt vor dem Kaffee ein Duell, probiert den Tipp, und der wird der neue Beste', async ({
	browser
}) => {
	test.setTimeout(120_000);
	const page = await geraetFreischalten(browser);
	await beispielstandLaden(page, 'Duelle');
	await page.goto('/', { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: 'Giang' }).click();
	await page.getByRole('button', { name: 'Milchgetränk' }).click();
	await duellGewinnen(page);
	await expect(page.getByText('Milchgetränk mit 32 g')).toBeVisible();
	await expect(page.getByText('Nächstes Mal: 4 g weniger in die Tasse')).toBeVisible();
	await page.getByRole('radio', MILCH_ERSCHLAGEN).click();
	await expect(page.getByText('Nächstes Mal: 2 g mehr in die Tasse')).toBeVisible();
	await page.getByRole('button', { name: 'Probieren' }).click();
	await expect(page.getByRole('heading', AKTIV)).toBeVisible({ timeout: 15_000 });
	await expect(page.getByText('Neu zum Probieren: 2 g mehr in die Tasse')).toBeVisible();

	await page.goto('/testpult', { waitUntil: 'networkidle' });
	await page.getByLabel('Kurve').selectOption('shot-2026-12-24T09-19-27');
	await page.getByRole('button', { name: 'Abspielen' }).click();
	await page.getByRole('link', { name: 'Zum Start' }).click();
	await expect(page.getByText('Shot gespeichert: 35,6 g')).toBeVisible({ timeout: 80_000 });

	await page.getByRole('link', { name: /Wie war der\? heute.*Milchgetränk/i }).click();
	await duellGewinnen(page);
	await expect(page.getByText('Milchgetränk mit 34 g')).toBeVisible();
});

test('in WebKit und Handygröße gewinnt der Neue, und der Tipp liegt beim nächsten Mal bereit', async ({
	browser
}) => {
	const freigeschaltet = await geraetFreischalten(browser);
	await beispielstandLaden(freigeschaltet, 'Duelle');
	const page = await handyInWebkit(freigeschaltet);

	await page.goto('/', { waitUntil: 'networkidle' });
	await page.getByRole('link', { name: 'Wie war der?' }).first().tap();
	await duellGewinnen(page, 'tap');
	await page.getByRole('radio', MILCH_ERSCHLAGEN).tap();
	await expect(page.getByText('Nächstes Mal: 2 g mehr in die Tasse')).toBeVisible();
	await page.getByRole('button', { name: 'Probieren' }).tap();
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
	await expect(page.getByText('Liegt beim nächsten Milchgetränk bereit')).toBeVisible();
	await page.context().browser()?.close();
});

async function duellGewinnen(page: Page, art: 'click' | 'tap' = 'click'): Promise<void> {
	await expect(
		page.getByRole('heading', { name: 'Welches Milchgetränk war besser?' })
	).toBeVisible();
	await page.getByRole('button', { name: 'Der Neue' })[art]();
	await expect(page.getByRole('heading', { name: 'Neuer Bester!' })).toBeVisible();
}
