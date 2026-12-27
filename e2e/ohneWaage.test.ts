import { expect, test } from '@playwright/test';
import {
	AKTIV,
	milchgetraenkFuerGiangAntippen,
	geraetFreischalten,
	neuePackungLaden
} from './geraete';

test('ohne Waage trägt Giang Gramm und Sekunden am Display von Hand ein', async ({ browser }) => {
	const page = await geraetFreischalten(browser);
	await neuePackungLaden(page);
	await page.getByRole('button', { name: 'Abspielen' }).click();
	await page.getByRole('button', { name: 'Waage aus' }).click();
	await page.getByRole('link', { name: 'Zum Start' }).click();
	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
	await expect(page.getByText('Waage einschalten')).toBeHidden();

	await milchgetraenkFuerGiangAntippen(page);
	await expect(page.getByText('Waage einschalten')).toBeVisible();
	await page.getByRole('button', { name: 'Shot fertig' }).click();
	const eingabe = page.getByRole('dialog', { name: 'Wie viel ist drin?' });
	await eingabe.getByLabel('Gramm in der Tasse').fill('36,5');
	await eingabe.getByLabel('Sekunden am Display').fill('28');
	await eingabe.getByRole('button', { name: 'Speichern' }).click();

	await expect(page.getByRole('heading', { name: 'Wer hat Durst?' })).toBeVisible();
	await expect(page.getByText('Shot gespeichert: 36,5 g, 28 s am Display')).toBeVisible();
	await expect(eingabe).toBeHidden();
	await page.getByRole('heading', { name: 'Wer hat Durst?' }).click();
	await expect(page.getByText('Shot gespeichert')).toBeHidden();
	await expect(page.getByText(AKTIV.name)).toBeHidden();
});
