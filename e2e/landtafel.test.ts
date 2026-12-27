import { expect, test, type Locator } from '@playwright/test';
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

		await test.step(`${name}: die Postkarte blättert mit Pfeil und Wisch, danach schließt die Tafel`, async () => {
			await oeffnen('Brasilien');
			const postkarte = tafel.locator('.postkarte');
			const zeigt = (text: string) => expect(postkarte.locator('[aria-live]')).toContainText(text);
			const vor = postkarte.getByRole('button', { name: 'Postkarte aus Brasilien, nächste Seite' });
			const zurueck = postkarte.getByRole('button', {
				name: 'Postkarte aus Brasilien, vorige Seite'
			});
			await zeigt('Lokomotive');
			await vor[antippen]();
			await zeigt('Arabica und Robusta');
			await zurueck[antippen]();
			await zeigt('Lokomotive');
			await expect.poll(() => istSeitlichGanzZuSehen(postkarte)).toBe(true);

			await wischen(postkarte, -120);
			await zeigt('Arabica und Robusta');
			await wischen(postkarte, -120);
			await zeigt('So schmeckt’s');
			await wischen(postkarte, 120);
			await zeigt('Arabica und Robusta');
			await postkarte[antippen]({ position: { x: 100, y: 200 } });
			await vor[antippen]();
			await zeigt('So schmeckt’s');

			await expect(tafel).toHaveAccessibleName('Brasilien');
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

function istSeitlichGanzZuSehen(karte: Locator): Promise<boolean> {
	return karte.evaluate((element) => {
		const { left, right } = element.getBoundingClientRect();
		return left >= 0 && right <= innerWidth;
	});
}

async function wischen(karte: Locator, weite: number) {
	const finger = { pointerId: 7, pointerType: 'touch', isPrimary: true, clientY: 600 };
	await karte.dispatchEvent('pointerdown', { ...finger, clientX: 200 });
	await karte.dispatchEvent('pointermove', { ...finger, clientX: 200 + weite / 2 });
	await karte.dispatchEvent('pointermove', { ...finger, clientX: 200 + weite });
	await karte.dispatchEvent('pointerup', { ...finger, clientX: 200 + weite });
}
