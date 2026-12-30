import { expect, test, type Browser, type Page } from '@playwright/test';
import { beispielstandLaden, fehlerSammeln, geraetFreischalten, handyInWebkit } from './geraete';
import { passwortAbsenden } from './passwort';

const HANDY = { width: 390, height: 844 };
const ABBILD = '.abbild';
const LADEANZEIGE = '.laden';

test('ein Tipp während des Übergangs führt weiter und lässt kein Abbild liegen, in Chromium und WebKit', async ({
	browser
}) => {
	test.setTimeout(120_000);
	for (const { name, page, antippen, schliessen } of await geraeteOeffnen(browser)) {
		await test.step(name, async () => {
			const fehler = fehlerSammeln(page);
			const abbilder = page.locator(ABBILD);
			await page.goto('/bohnen', { waitUntil: 'networkidle' });

			await page.getByRole('link', { name: 'Weltkarte' })[antippen]();
			await expect(page).toHaveURL('/bohnen/weltkarte');
			await expect(abbilder).toHaveCount(1);
			await page.getByRole('link', { name: 'Album' })[antippen]();
			await expect(page).toHaveURL('/bohnen/album');
			await expect(abbilder).toHaveCount(2);

			await zuEndeFliegenLassen(page);
			await expect(abbilder).toHaveCount(0);
			await expect(page.getByRole('heading', { name: 'Afrika' })).toBeVisible();
			expect(fehler).toEqual([]);
		});
		await schliessen();
	}
});

test('in der ruhigen Fassung entsteht beim Wechsel nie ein Abbild, in Chromium und WebKit', async ({
	browser
}) => {
	test.setTimeout(120_000);
	for (const { name, page, antippen, schliessen } of await geraeteOeffnen(browser)) {
		await test.step(name, async () => {
			const fehler = fehlerSammeln(page);
			await page.emulateMedia({ reducedMotion: 'reduce' });
			await page.goto('/bohnen', { waitUntil: 'networkidle' });

			await page.getByRole('link', { name: 'Weltkarte' })[antippen]();
			await expect(page).toHaveURL('/bohnen/weltkarte');
			await page.getByRole('link', { name: 'Album' })[antippen]();
			await expect(page.getByRole('heading', { name: 'Afrika' })).toBeVisible();

			expect(await page.evaluate(() => Reflect.get(window, 'abbilder'))).toBe(0);
			expect(fehler).toEqual([]);
		});
		await schliessen();
	}
});

test('ohne gültigen Zugang führen ein Link und „Zurück“ zur Passwortseite, und sie ist bedienbar, in Chromium und WebKit', async ({
	browser
}) => {
	test.setTimeout(120_000);
	const geraete = await geraeteOeffnen(browser);
	for (const { name, page, antippen, behaeltCookie, schliessen } of geraete) {
		const zugang = await page.context().cookies();
		const passwortfeld = page.getByLabel('Haushaltspasswort');
		const linkAntippen = () => page.getByRole('link', { name: 'Album' })[antippen]();
		const wege = { Link: linkAntippen, Zurück: () => page.goBack() };
		for (const [weg, gehen] of Object.entries(wege)) {
			await test.step(`${name}, ${weg}`, async () => {
				await page.context().addCookies(zugang);
				await page.goto('/bohnen/album', { waitUntil: 'networkidle' });
				await page.getByRole('link', { name: 'Weltkarte' })[antippen]();
				await expect(page).toHaveURL('/bohnen/weltkarte');
				await page.reload({ waitUntil: 'networkidle' });
				const fehler = fehlerSammeln(page);
				await page.context().clearCookies();

				await gehen();
				await expect(passwortfeld).toBeVisible();
				await expect(page.getByText('Einen Moment …')).toHaveCount(0);
				await passwortfeld[antippen]();
				await expect(passwortfeld).toBeFocused();
				expect(fehler).toEqual([]);

				if (!behaeltCookie) return;
				await passwortAbsenden(page);
				await expect(page.getByRole('heading', { name: 'Afrika' })).toBeVisible();
				await expect(page).toHaveURL('/bohnen/album');
				expect(fehler).toEqual([]);
			});
		}
		await schliessen();
	}
});

async function geraeteOeffnen(browser: Browser) {
	const chromium = await geraetFreischalten(browser);
	await beispielstandLaden(chromium, 'Volles Regal');
	await chromium.setViewportSize(HANDY);
	const safari = await handyInWebkit(chromium);
	const geraete = [
		{
			name: 'Chromium',
			page: chromium,
			antippen: 'click',
			behaeltCookie: true,
			schliessen: () => chromium.close()
		},
		{
			name: 'WebKit',
			page: safari,
			antippen: 'tap',
			behaeltCookie: false,
			schliessen: () => safari.context().browser()?.close()
		}
	] as const;
	for (const { page } of geraete) {
		await page.addInitScript(abbilderZaehlenUndBremsen, ABBILD);
		await page.addInitScript(ladeanzeigeVerstecken, LADEANZEIGE);
	}
	return geraete;
}

function abbilderZaehlenUndBremsen(selektor: string) {
	let abbilder = 0;
	Object.defineProperty(window, 'abbilder', { get: () => abbilder });
	new MutationObserver((aenderungen) => {
		for (const knoten of aenderungen.flatMap(({ addedNodes }) => [...addedNodes])) {
			if (!(knoten instanceof Element) || !knoten.matches(selektor)) continue;
			abbilder++;
			for (const flug of knoten.getAnimations({ subtree: true })) flug.playbackRate = 0.01;
		}
	}).observe(document, { childList: true, subtree: true });
}

// Nach 0,5 s deckt sie die Seite zu, dann fliegt kein Abbild. So lange braucht ein voller Rechner.
function ladeanzeigeVerstecken(selektor: string) {
	const stil = new CSSStyleSheet();
	stil.replaceSync(`${selektor} { animation: none !important; }`);
	document.adoptedStyleSheets.push(stil);
}

async function zuEndeFliegenLassen(page: Page) {
	await page.locator(ABBILD).evaluateAll((abbilder) => {
		for (const flug of abbilder.flatMap((abbild) => abbild.getAnimations({ subtree: true }))) {
			flug.playbackRate = 1;
		}
	});
}
