import { prefersReducedMotion } from 'svelte/motion';
import { STIMMUNGEN, type Stimmung } from '#lib/figuren.ts';
import { uebergang } from '#lib/uebergang.svelte.ts';
import { lageLesen, wechselSpielen } from './figurwechsel.ts';

interface Platz {
	bild: SVGSVGElement;
	ort: DOMRect;
	lage: DOMMatrix;
	stimmung: Stimmung;
	istHinterDerTheke: boolean;
}

type Plaetze = Map<string, Platz>;

const GLEITEN = 460;
const HUEPFEN = 430;
const ZUSAMMENRUECKEN = 1100;
const ABTAUCHEN = 380;
const WURF = 680;
const AUSHOLEN = 640;
const AUFWERFEN = 760;
const SPRUNG = { delay: 260, duration: 620 };
const INS_KNIE = 0.2;
const WURFHOEHE = 150;
const EINBLENDEN = 220;
const FALLEN = 560;
const AUFKLATSCHEN = 160;
const AUSBREITEN = 1000;
const SCHILD = 340;

export function plaetzeMerken(buehne: Element): Plaetze {
	const bilder = [...buehne.querySelectorAll<SVGSVGElement>('[data-gleit]')].filter((bild) =>
		bild.checkVisibility()
	);
	return new Map(
		bilder.map((bild) => [
			bild.dataset.gleit ?? '',
			{
				bild,
				ort: bild.getBoundingClientRect(),
				lage: lageLesen(bild),
				stimmung: STIMMUNGEN.find((eine) => bild.classList.contains(eine)) ?? 'wartet',
				istHinterDerTheke: bild.style.zIndex === '-1'
			}
		])
	);
}

export function figurenBewegen(buehne: Element, abgang: Element, vorher: Plaetze): void {
	if (prefersReducedMotion.current) return;
	const jetzt = plaetzeMerken(buehne);
	for (const [name, platz] of jetzt) {
		const alter = vorher.get(name);
		if (alter?.bild === platz.bild) continue;
		if (alter && abgang.contains(alter.bild)) alter.bild.remove();
		if (alter) gleiten(platz, alter);
		else if (platz.stimmung === 'schlaeft') einblenden(platz.bild);
		else auftauchen(platz);
	}
	for (const [name, alter] of vorher) {
		if (!jetzt.has(name)) abtauchen(alter, abgang);
	}
}

function gleiten({ bild, ort, stimmung }: Platz, alter: Platz): void {
	const duration = stimmung === 'schlaeft' ? ZUSAMMENRUECKEN : GLEITEN;
	if (alter.istHinterDerTheke) hinterDieTheke(bild, duration);
	imBogenBewegen(bild, { von: alter.ort, nach: ort, duration });
	wechselSpielen(bild, { von: alter.stimmung, nach: stimmung, lage: alter.lage });
}

export function huepfen(bild: Element, von: DOMRect): Animation | undefined {
	if (prefersReducedMotion.current) return undefined;
	return imBogenBewegen(bild, { von, nach: bild.getBoundingClientRect(), duration: HUEPFEN });
}

function imBogenBewegen(
	bild: Element,
	{ von, nach, duration }: { von: DOMRect; nach: DOMRect; duration: number }
): Animation {
	const x = von.left + von.width / 2 - (nach.left + nach.width / 2);
	const y = von.bottom - nach.bottom;
	const groesse = von.height / nach.height;
	const hoehe = Math.min(60, Math.hypot(x, y) * 0.16);
	const bewegung = bild.animate(
		[{ transform: `translate(${x}px, ${y}px) scale(${groesse})` }, { transform: 'none' }],
		{ duration, easing: 'ease-in-out' }
	);
	bild.animate(
		[
			{ transform: 'none', easing: 'ease-out' },
			{ transform: `translateY(${-hoehe}px)`, easing: 'ease-in' },
			{ transform: 'none' }
		],
		{ duration, composite: 'add' }
	);
	return bewegung;
}

export function kroneWerfen(
	krone: Element,
	von: DOMRect,
	{ delay = 0, duration = WURF, mindesthoehe = 0 } = {}
): Animation {
	uebergang.beenden();
	if (prefersReducedMotion.current) {
		return krone.animate([{ opacity: 0 }, { opacity: 1 }], { duration: EINBLENDEN });
	}
	const nach = krone.getBoundingClientRect();
	const x = von.left + von.width / 2 - (nach.left + nach.width / 2);
	const y = von.top + von.height / 2 - (nach.top + nach.height / 2);
	const hoehe = Math.min(WURFHOEHE, Math.max(mindesthoehe, Math.abs(x) * 0.3));
	const drehung = Math.sign(x) * 380;
	const bilder = Array.from({ length: 25 }, (_, i) => {
		const weg = i / 24;
		const hoch = hoehe * 4 * weg * (1 - weg);
		const ort = `translate(${x * (1 - weg)}px, ${y * (1 - weg) - hoch}px)`;
		return { transform: `${ort} rotate(${drehung * (1 - weg)}deg)` };
	});
	return krone.animate(bilder, { delay, duration, easing: 'linear', fill: 'backwards' });
}

export function kroneAufwerfen(
	krone: Element,
	figur: Element,
	nach: Animation | undefined
): Animation {
	const wartet = nach?.playState === 'running' ? HUEPFEN - Number(nach.currentTime) : 0;
	const { left, top, width, height } = figur.getBoundingClientRect();
	const flug = kroneWerfen(krone, new DOMRect(left, top, width, 0), {
		delay: wartet + AUSHOLEN,
		duration: AUFWERFEN,
		mindesthoehe: height
	});
	if (prefersReducedMotion.current) return flug;
	const sprung = { ...SPRUNG, delay: wartet + SPRUNG.delay };
	figur.animate(
		[
			{ transform: 'none' },
			{ transform: `scale(1.12, ${1 - INS_KNIE})`, offset: 0.35 },
			{ transform: 'translateY(-36%) scale(0.92, 1.14)', offset: 0.7 },
			{ transform: 'none' }
		],
		sprung
	);
	krone.animate(
		[
			{ transform: 'none' },
			{ transform: `translateY(${height * INS_KNIE}px)`, offset: 0.35 },
			{ transform: 'none', offset: 0.6 },
			{ transform: 'none' }
		],
		{ ...sprung, composite: 'add' }
	);
	return flug;
}

export function tropfenFallen(ecke: Element): Animation[] {
	const teil = (klasse: string) => ecke.querySelector(`.${klasse}`);
	const [tropfen, flaeche, schild] = [teil('tropfen'), teil('flaeche'), teil('schild')];
	if (!tropfen || !flaeche) return [];
	if (prefersReducedMotion.current) {
		return [flaeche, schild].flatMap(
			(einer) => einer?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: EINBLENDEN }) ?? []
		);
	}
	const hoehe = tropfen.getBoundingClientRect().bottom - ecke.getBoundingClientRect().top;
	const spaeter = (delay: number, duration: number) =>
		({ delay, duration, fill: 'backwards' }) as const;
	const fall = tropfen.animate(
		[
			{ transform: `translateY(${-hoehe}px) scale(0.5)`, opacity: 0 },
			{ transform: `translateY(${-hoehe}px)`, opacity: 1, offset: 0.12, easing: 'ease-in' },
			{ transform: 'scale(0.9, 1.15)', opacity: 1, offset: FALLEN / (FALLEN + AUFKLATSCHEN) },
			{ transform: 'scale(2.6, 0.2)', opacity: 0 }
		],
		{ duration: FALLEN + AUFKLATSCHEN }
	);
	const ausbreiten = flaeche.animate(
		[
			{ transform: 'scale(0.05)', opacity: 0 },
			{ transform: 'scale(0.15)', opacity: 1, offset: 0.08, easing: 'ease-in-out' },
			{ transform: 'scale(1.08)', offset: 0.7, easing: 'ease-in-out' },
			{ transform: 'scale(0.98)', offset: 0.86, easing: 'ease-out' },
			{ transform: 'none' }
		],
		spaeter(FALLEN, AUSBREITEN)
	);
	const aufhaengen = schild?.animate(
		[
			{ transform: 'translateY(40%) scale(0.4)', opacity: 0 },
			{ transform: 'scale(1.1)', opacity: 1, offset: 0.7 },
			{ transform: 'none' }
		],
		spaeter(FALLEN + AUSBREITEN, SCHILD)
	);
	return [fall, ausbreiten, aufhaengen].flatMap((bewegung) => bewegung ?? []);
}

function einblenden(bild: SVGSVGElement): void {
	bild.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ZUSAMMENRUECKEN });
}

function auftauchen({ bild }: Platz): void {
	hinterDieTheke(bild, GLEITEN);
	bild.animate(
		[
			{ transform: 'translateY(101%)' },
			{ transform: 'translateY(-7%)', offset: 0.7 },
			{ transform: 'none' }
		],
		{ duration: GLEITEN, easing: 'cubic-bezier(0.3, 0.8, 0.4, 1)' }
	);
}

function abtauchen({ bild, ort }: Platz, abgang: Element): void {
	const geist = bild.cloneNode(true);
	if (!(geist instanceof SVGSVGElement)) return;
	const rahmen = abgang.getBoundingClientRect();
	Object.assign(geist.style, {
		position: 'absolute',
		left: `${ort.left - rahmen.left}px`,
		top: `${ort.top - rahmen.top}px`,
		width: `${ort.width}px`,
		height: `${ort.height}px`
	});
	abgang.append(geist);
	hinterDieTheke(geist, ABTAUCHEN);
	const weg = geist.animate(
		[
			{ transform: 'none' },
			{ transform: 'translateY(-7%)', offset: 0.22 },
			{ transform: 'translateY(130%)' }
		],
		{ duration: ABTAUCHEN, easing: 'ease-in', fill: 'forwards' }
	);
	const entfernen = () => geist.remove();
	weg.finished.then(entfernen, entfernen);
}

function hinterDieTheke(bild: SVGSVGElement, dauer: number): void {
	bild.style.zIndex = '-1';
	setTimeout(() => bild.style.removeProperty('z-index'), dauer);
}
