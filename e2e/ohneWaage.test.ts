import { expect, test, type Page } from '@playwright/test';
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

test('verstummt die verbundene Waage, hält Giang den Shot trotzdem von Hand fest', async ({
	browser
}) => {
	const page = await geraetFreischalten(browser);
	await neuePackungLaden(page);
	await page.getByRole('button', { name: 'Abspielen' }).click();
	await expect(page.getByText('Verbunden', { exact: true })).toBeVisible();
	await waageVerstummen(page);
	await page.getByRole('link', { name: 'Zum Start' }).click();
	await milchgetraenkFuerGiangAntippen(page);

	await expect(page.getByRole('button', { name: 'Tara' })).toBeVisible();
	await expect(page.getByText('Shot nicht erkannt')).toBeHidden();
	await page.getByRole('button', { name: 'Shot fertig' }).click();
	const eingabe = page.getByRole('dialog', { name: 'Wie viel ist drin?' });
	await eingabe.getByLabel('Gramm in der Tasse').fill('34');
	await eingabe.getByLabel('Sekunden am Display').fill('27');
	await eingabe.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Shot gespeichert: 34 g, 27 s am Display')).toBeVisible();

	await page.getByRole('link', { name: 'Verlauf' }).click();
	const heutige = page.getByRole('region', { name: 'Heute' }).getByRole('link');
	await expect(heutige).toContainText(['34 g, 27 s am Display']);
});

async function waageVerstummen(page: Page): Promise<void> {
	await page.evaluate(() => {
		const schicken = Reflect.get(EventTarget.prototype, 'dispatchEvent');
		EventTarget.prototype.dispatchEvent = function (ereignis) {
			const istMesswert = ereignis.type === 'characteristicvaluechanged';
			return istMesswert || Reflect.apply(schicken, this, [ereignis]);
		};
	});
}
