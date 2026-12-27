import { expect, test } from '@playwright/test';
import type { Steuerungsbefehl } from '../src/simulierte-fellow/steuerung';
import {
	AKTIV,
	geraetFreischalten,
	giangsMilchgetraenkAntippen,
	neuePackungLaden
} from './geraete';

let fellowSteuern: (befehl: Steuerungsbefehl) => Promise<void>;

test.beforeEach(({ baseURL, request }) => {
	const adresse = new URL('/steuerung', baseURL);
	adresse.port = String(Number(adresse.port) + 1);
	fellowSteuern = async (befehl) => {
		await expect(await request.post(adresse.href, { data: befehl })).toBeOK();
	};
});

test.afterEach(() => fellowSteuern({ schalter: 'nicht-erreichbar', an: false }));

test('fällt die Fellow aus, trinkt Giang mit dem Rezept, das schon auf der Maschine liegt', async ({
	browser
}) => {
	const page = await geraetFreischalten(browser);
	await neuePackungLaden(page);
	await giangsMilchgetraenkAntippen(page);
	await fellowSteuern({ schalter: 'nicht-erreichbar', an: true });

	await page.getByRole('link', { name: 'Start' }).click();
	await page.getByRole('link', { name: 'Giang', exact: true }).click();
	await page.getByRole('button', { name: 'Milchgetränk' }).click();
	await expect(page.getByRole('heading', { name: 'Maschine nicht erreichbar' })).toBeFocused({
		timeout: 15_000
	});
	await expect(
		page.getByText('Am Display liegt in „G Milchgetraenk“ noch Version 1.')
	).toBeVisible();

	await page.getByRole('button', { name: 'Ohne Übertragen weiter' }).click();
	const waehlen = page.getByRole('heading', { name: 'Wähle am Display „G Milchgetraenk“' });
	await expect(waehlen).toBeFocused();
	await expect(page.getByText(AKTIV.name)).toBeHidden();

	await page.getByRole('button', { name: 'Shot fertig' }).click();
	const eingabe = page.getByRole('dialog', { name: 'Wie viel ist drin?' });
	await eingabe.getByLabel('Gramm in der Tasse').fill('36');
	await eingabe.getByLabel('Sekunden am Display').fill('29');
	await eingabe.getByRole('button', { name: 'Speichern' }).click();
	await expect(page.getByText('Shot gespeichert: 36 g, 29 s am Display')).toBeVisible();
});
