import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client';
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
import { MCP_SCHLUESSEL } from './passwort';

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
		const schliessen = async () => {
			await tafel.getByRole('button', { name: 'Schließen' })[antippen]();
			await expect(tafel).toBeHidden();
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
			if (page === handy) await schliessen();
			await oeffnen('Kolumbien');
			await schliessen();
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

test('am Handy ist hinter der Landtafel nichts erreichbar, und „Schließen“ bleibt beim Rollen stehen', async ({
	browser
}) => {
	const rechner = await geraetFreischalten(browser);
	await beispielstandLaden(rechner, 'Volles Regal');
	const handy = await handyInWebkit(rechner);
	await handy.goto('/bohnen/weltkarte', { waitUntil: 'networkidle' });
	const dahinter = [
		handy.getByRole('link', { name: 'Album' }),
		handy.getByRole('button', { name: 'Kolumbien, ' })
	];
	const tuete = handy.getByRole('button', { name: 'Brasilien, 2 Bohnen' });
	const tafel = handy.getByRole('complementary', { name: 'Brasilien' });
	const schliessen = tafel.getByRole('button', { name: 'Schließen' });

	await tuete.tap();
	await expect(tafel).toBeVisible();
	for (const verdecktes of [...dahinter, tuete]) expect(await nimmtFokusAn(verdecktes)).toBe(false);

	const gerollt = await tafel.evaluate((element) => {
		element.scrollTop = element.scrollHeight;
		return element.scrollTop;
	});
	expect(gerollt).toBeGreaterThan(0);
	await expect(schliessen).toBeInViewport({ ratio: 1 });
	await schliessen.tap();
	await expect(tafel).toBeHidden();
	await expect(tuete).toBeFocused();
	for (const wiederDa of dahinter) expect(await nimmtFokusAn(wiederDa)).toBe(true);
	await handy.context().browser()?.close();
});

test('auf der Weltkarte wachsen in einem Land höchstens sieben Sträucher, und kleine Länder bekommen keine Schilder', async ({
	browser,
	baseURL
}) => {
	const page = await geraetFreischalten(browser);
	await page.setViewportSize({ width: 1440, height: 900 });
	await beispielstandLaden(page, 'Volles Regal');
	const client = new Client({ name: 'playwright', version: '1.0.0' });
	await client.connect(
		new StreamableHTTPClientTransport(new URL('/mcp', baseURL), {
			requestInit: { headers: { authorization: `Bearer ${MCP_SCHLUESSEL}` } }
		})
	);
	const angaben = { name: 'Korallenriff', roestgrad: 'mittel', herkunft: ['Australien'] };
	await client.callTool({ name: 'bohneSpeichern', arguments: { angaben } });
	await client.close();
	await page.goto('/bohnen/weltkarte', { waitUntil: 'networkidle' });

	const bepflanzen = async (land: string) => {
		await page.getByRole('button', { name: `${land}, ` }).press('Enter');
		await expect(page.getByRole('complementary')).toHaveAccessibleName(land);
		await expect(page.locator('.strauch')).not.toHaveCount(0);
		return {
			straeucher: await page.locator('.strauch').count(),
			schilder: await page.locator('.strauch .schild').count()
		};
	};
	expect((await bepflanzen('Australien')).straeucher).toBe(7);
	for (const land of ['Brasilien', 'Kolumbien']) {
		const { straeucher, schilder } = await bepflanzen(land);
		expect(straeucher, land).toBeLessThanOrEqual(7);
		expect(schilder, land).toBeGreaterThan(0);
	}
	for (const land of ['Ruanda', 'Guatemala', 'El Salvador']) {
		const { straeucher, schilder } = await bepflanzen(land);
		expect(straeucher, land).toBeLessThanOrEqual(7);
		expect(schilder, land).toBe(0);
	}
});

function istSeitlichGanzZuSehen(karte: Locator): Promise<boolean> {
	return karte.evaluate((element) => {
		const { left, right } = element.getBoundingClientRect();
		return left >= 0 && right <= innerWidth;
	});
}

function nimmtFokusAn(element: Locator): Promise<boolean> {
	return element.evaluate((ziel: HTMLElement) => {
		ziel.focus();
		return document.activeElement === ziel;
	});
}

async function wischen(karte: Locator, weite: number) {
	const finger = { pointerId: 7, pointerType: 'touch', isPrimary: true, clientY: 600 };
	await karte.dispatchEvent('pointerdown', { ...finger, clientX: 200 });
	await karte.dispatchEvent('pointermove', { ...finger, clientX: 200 + weite / 2 });
	await karte.dispatchEvent('pointermove', { ...finger, clientX: 200 + weite });
	await karte.dispatchEvent('pointerup', { ...finger, clientX: 200 + weite });
}
