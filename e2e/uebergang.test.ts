import { expect, test, type Browser, type Page } from '@playwright/test';
import { beispielstandLaden, fehlerSammeln, geraetFreischalten, handyInWebkit } from './geraete';

const HANDY = { width: 390, height: 844 };
const ABBILD = '.abbild';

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

async function geraeteOeffnen(browser: Browser) {
	const chromium = await geraetFreischalten(browser);
	await beispielstandLaden(chromium, 'Volles Regal');
	await chromium.setViewportSize(HANDY);
	const safari = await handyInWebkit(chromium);
	const geraete = [
		{ name: 'Chromium', page: chromium, antippen: 'click', schliessen: () => chromium.close() },
		{
			name: 'WebKit',
			page: safari,
			antippen: 'tap',
			schliessen: () => safari.context().browser()?.close()
		}
	] as const;
	for (const { page } of geraete) await page.addInitScript(abbilderZaehlenUndBremsen, ABBILD);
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

async function zuEndeFliegenLassen(page: Page) {
	await page.locator(ABBILD).evaluateAll((abbilder) => {
		for (const flug of abbilder.flatMap((abbild) => abbild.getAnimations({ subtree: true }))) {
			flug.playbackRate = 1;
		}
	});
}
