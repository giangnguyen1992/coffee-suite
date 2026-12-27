import type { Page } from '@playwright/test';
import { z } from 'zod';

const GEDULD = 30_000;
const BILDDAUER = 1000 / 60;

type Ziel = { selektor: string; text?: string } | { gedreht: string };

export async function tippen(page: Page, selektor: string, zeigt: Ziel, hoechstens?: number) {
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
	await gezeichnetAbwarten(page, zeigt, hoechstens);
	return { getippt: await zeitpunkt(page, 'getippt'), gezeigt: await zeitpunkt(page, 'gezeigt') };
}

export async function tippenBisEsWirkt(page: Page, selektor: string, zeigt: Ziel, wirkt: string) {
	const ende = Date.now() + GEDULD;
	let fehler: unknown;
	while (Date.now() < ende) {
		try {
			return (await tippen(page, selektor, zeigt, 100)).gezeigt;
		} catch (gescheitert) {
			fehler = gescheitert;
		}
		if ((await page.locator(wirkt).count()) > 0) {
			await gezeichnetAbwarten(page, zeigt);
			return zeitpunkt(page, 'gezeigt');
		}
	}
	throw new Error(`Kein Tipp auf ${selektor} hat in ${GEDULD / 1000} s gewirkt`, { cause: fehler });
}

async function gezeichnetAbwarten(page: Page, ziel: Ziel, hoechstens?: number) {
	const zeichnen = (ziel: Ziel) => {
		const MESSBAR = Math.sin(Math.PI / 180);
		const istZuSehen = (element: Element) =>
			'gedreht' in ziel
				? Math.abs(new DOMMatrix(getComputedStyle(element).transform).m13) > MESSBAR
				: element.textContent.includes(ziel.text ?? '');
		const selektor = 'gedreht' in ziel ? ziel.gedreht : ziel.selektor;
		if ([...document.querySelectorAll(selektor)].some(istZuSehen))
			setTimeout(() => performance.mark('gezeigt'));
		return performance.getEntriesByName('gezeigt').length > 0;
	};
	await page.waitForFunction(zeichnen, ziel, { timeout: hoechstens });
}

async function zeitpunkt(page: Page, marke: 'getippt' | 'gezeigt'): Promise<number> {
	return page.evaluate((name) => {
		const [erste] = performance.getEntriesByName(name);
		return erste ? performance.timeOrigin + erste.startTime : NaN;
	}, marke);
}

export async function bildabstaende(
	page: Page,
	waehrend: () => Promise<void>,
	nurWennBewegt?: string
): Promise<number[]> {
	const zeiten = await page.evaluateHandle((bewegtes) => {
		const teil = bewegtes ? document.querySelector<HTMLElement>(bewegtes) : null;
		const gesammelt: number[] = [];
		let vorige: string | undefined;
		const merken = (zeit: number) => {
			const lage = teil?.style.transform;
			if (!teil || lage !== vorige) gesammelt.push(zeit);
			vorige = lage;
			requestAnimationFrame(merken);
		};
		requestAnimationFrame(merken);
		return gesammelt;
	}, nurWennBewegt);
	await waehrend();
	return abstaende(await zeiten.jsonValue());
}

export async function bildabstaendeSolange(
	page: Page,
	selektor: string,
	ausloesen: () => Promise<unknown>
) {
	const sammeln = (selektor: string) => {
		const gesammelt: number[] = [];
		const merken = (zeit: number) => {
			if (document.querySelector(selektor)) gesammelt.push(zeit);
			else if (gesammelt.length > 0) return void Object.assign(window, { sichtbare: sichtbare() });
			requestAnimationFrame(merken);
		};
		const sichtbare = () => {
			const [gemalt] = performance.getEntriesByName('first-contentful-paint');
			if (!gemalt) throw new Error('Der Browser hat nichts gezeichnet');
			const davor = gesammelt.findLastIndex((zeit) => zeit <= gemalt.startTime);
			return gesammelt.slice(Math.max(0, davor));
		};
		requestAnimationFrame(merken);
	};
	await page.addInitScript(sammeln, selektor);
	await page.evaluate(sammeln, selektor);
	await ausloesen();
	const bilder = await page.waitForFunction(() => Reflect.get(window, 'sichtbare'));
	return abstaende(z.array(z.number()).parse(await bilder.jsonValue()));
}

export async function bildabstaendeNachTipp(page: Page, selektor: string, begleiter: string) {
	const bilder = page.evaluate(
		(gesuchter) =>
			new Promise<{ zeiten: number[]; davor: number; daAb: number }>((fertig) => {
				const zeiten: number[] = [];
				let davor = -1;
				let daAb = 0;
				const merken = (zeit: number) => {
					zeiten.push(zeit);
					const istDa = document.querySelector(gesuchter) !== null;
					if (istDa && davor < 0) {
						davor = zeiten.length - 1;
						daAb = performance.now();
					}
					if (!istDa && davor >= 0) return fertig({ zeiten, davor, daAb });
					requestAnimationFrame(merken);
				};
				const anfangen = ({ timeStamp }: PointerEvent) => merken(timeStamp);
				addEventListener('pointerdown', anfangen, { capture: true, once: true });
			}),
		begleiter
	);
	await page.locator(selektor).first().tap();
	const { zeiten, davor, daAb } = await bilder;
	const [naechstes = daAb, ...uebrige] = zeiten.slice(davor + 1);
	const ersterAbstand = Math.max(BILDDAUER, naechstes - daAb);
	return {
		seitTipp: abstaende(zeiten),
		solangeDa: [ersterAbstand, ...abstaende([naechstes, ...uebrige])]
	};
}

function abstaende(bilder: number[]): number[] {
	return bilder.slice(1).map((zeit, vorige) => zeit - (bilder[vorige] ?? zeit));
}
