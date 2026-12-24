import type { Page } from '@playwright/test';

type Ziel = { selektor: string; text?: string };

export async function tippen(page: Page, selektor: string, zeigt: Ziel) {
	const flaeche = page.locator(selektor).first();
	await flaeche.waitFor();
	const kasten = await flaeche.boundingBox();
	if (!kasten) throw new Error(`${selektor} ist nicht zu sehen`);

	await page.evaluate(() => {
		performance.clearMarks();
		addEventListener(
			'pointerdown',
			({ timeStamp }) => performance.mark('getippt', { startTime: timeStamp }),
			{ capture: true, once: true }
		);
	});
	await page.touchscreen.tap(kasten.x + kasten.width / 2, kasten.y + kasten.height / 2);
	await gezeichnetAbwarten(page, zeigt);
	return { getippt: await zeitpunkt(page, 'getippt'), gezeigt: await zeitpunkt(page, 'gezeigt') };
}

async function gezeichnetAbwarten(page: Page, ziel: Ziel) {
	await page.waitForFunction(({ selektor, text = '' }) => {
		const zuSehen = [...document.querySelectorAll(selektor)].some((element) =>
			element.textContent.includes(text)
		);
		if (zuSehen) setTimeout(() => performance.mark('gezeigt'));
		return performance.getEntriesByName('gezeigt').length > 0;
	}, ziel);
}

async function zeitpunkt(page: Page, marke: 'getippt' | 'gezeigt'): Promise<number> {
	return page.evaluate((name) => {
		const [erste] = performance.getEntriesByName(name);
		return erste ? performance.timeOrigin + erste.startTime : NaN;
	}, marke);
}

export async function bildabstaende(page: Page, waehrend: () => Promise<void>): Promise<number[]> {
	const zeiten = await page.evaluateHandle(() => {
		const gesammelt: number[] = [];
		const merken = (zeit: number) => {
			gesammelt.push(zeit);
			requestAnimationFrame(merken);
		};
		requestAnimationFrame(merken);
		return gesammelt;
	});
	await waehrend();
	const bilder = await zeiten.jsonValue();
	return bilder.slice(1).map((zeit, vorige) => zeit - (bilder[vorige] ?? zeit));
}
