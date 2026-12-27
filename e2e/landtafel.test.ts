import { expect, test } from '@playwright/test';
import {
	adresseVon,
	beispielstandLaden,
	fehlerSammeln,
	geraetFreischalten,
	handyInWebkit,
	neuePackungLaden,
	zurueckkehren
} from './geraete';

test('die Landtafel wechselt, schließt und verliert ihr Floß ohne Fehler, auch in WebKit und Handygröße', async ({
	browser
}) => {
	test.setTimeout(120_000);
	const anderesGeraet = await geraetFreischalten(browser);
	const rechner = await geraetFreischalten(browser);
	await rechner.setViewportSize({ width: 1440, height: 900 });
	const handy = await handyInWebkit(anderesGeraet);
	const geraete = [
		{ name: 'Chromium', page: rechner, antippen: 'click' },
		{ name: 'WebKit', page: handy, antippen: 'tap' }
	] as const;

	for (const { name, page, antippen } of geraete) {
		const fehler = fehlerSammeln(page);
		const tafel = page.getByRole('complementary');
		const oeffnen = async (land: string) => {
			await page.getByRole('button', { name: `${land}, ` })[antippen]();
			await expect(tafel).toHaveAccessibleName(land);
		};
		const auffrischen = async () => {
			const antwort = page.waitForResponse(adresseVon('weltkarte'));
			await zurueckkehren(page);
			await antwort;
		};

		await test.step(`${name}: ein anderes Land nach dem Auffrischen`, async () => {
			await beispielstandLaden(anderesGeraet, 'Volles Regal');
			await page.goto('/bohnen/weltkarte', { waitUntil: 'networkidle' });
			await oeffnen('Brasilien');
			await auffrischen();
			await oeffnen('Kolumbien');
			await tafel.getByRole('button', { name: 'Schließen' })[antippen]();
			await expect(tafel).toBeHidden();
			expect(fehler).toEqual([]);
		});

		await test.step(`${name}: umgedrehte Postkarte ohne Auffrischen`, async () => {
			await oeffnen('Brasilien');
			await tafel.getByRole('button', { name: 'Postkarte aus Brasilien umdrehen' })[antippen]();
			await expect(tafel.getByText('So schmeckt’s').last()).toBeVisible();
			await tafel.getByRole('button', { name: 'Schließen' }).press('Enter');
			await expect(tafel).toBeHidden();
			expect(fehler).toEqual([]);
		});

		await test.step(`${name}: ein Floß verschwindet beim Auffrischen`, async () => {
			await oeffnen('Südamerika');
			await neuePackungLaden(anderesGeraet);
			await auffrischen();
			await expect(tafel).toBeHidden();
			await expect(page.getByRole('heading', { name: 'Bohnen' })).toBeFocused();
			expect(fehler).toEqual([]);
		});
	}
	await handy.context().browser()?.close();
});
