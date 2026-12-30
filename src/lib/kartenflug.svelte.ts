import { tick, untrack } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import { on } from 'svelte/events';
import { istRuhig } from './albummomente.svelte.ts';
import {
	blickAuf,
	entzerren,
	istSchmal,
	kartenzahl,
	liegtIn,
	rahmenFuer,
	type Kasten,
	type Mass,
	type Punkt,
	type Ziel
} from './kartenblick.ts';
import { istGrossregion } from './laender.ts';
import type { MapSpot } from './server/beanCatalog/index.ts';

export const TREIBGUT = 'treibgut';

const FLUGZEIT = 900;
const ABHEBEN = 200;
const NACHZIEHEN = 400;
const ZUGWEITE = 8;
const SCHRITT = 90;
const SPIELRAUM = 60;
const FUSS = 0.5;
const VERGROESSERT = 1.3;
const KLEINES_LAND = 120;
const BREITE_DER_TUETE = [0.16, 0.84] as const;
const BREITE_DES_STAPELS = [0.16, 1.1] as const;
const NIRGENDS = { x: 0, y: 0 };
const PFEILE: Partial<Record<string, Punkt>> = {
	ArrowLeft: { x: SCHRITT, y: 0 },
	ArrowRight: { x: -SCHRITT, y: 0 },
	ArrowUp: { x: 0, y: SCHRITT },
	ArrowDown: { x: 0, y: -SCHRITT }
};

export type Kartenflug = ReturnType<typeof kartenflugErzeugen>;

type Reise =
	| { art: 'welt'; mitte: string }
	| { art: 'erdteil'; erdteil: MapSpot['countryGroup'] }
	| { art: 'ort'; land: string };

export function kartenflugErzeugen(
	orte: () => MapSpot[],
	anfang: string,
	hatPostkarte: (land: string) => boolean
) {
	const groessen = new SvelteMap<string, { breite: number; hoehe: number; teile: Kasten[] }>();
	let mass = $state.raw<Mass>();
	let reise = $state.raw<Reise>({ art: 'welt', mitte: anfang });
	let schub = $state.raw<Punkt>(NIRGENDS);
	let gleitet = $state(false);
	let istUnterwegs = $state(false);
	let hebtAb = $state(false);
	let seitAbflug = 0;
	let vorDemAntippen: { land: string; reise: Reise; schub: Punkt } | undefined;
	let angeschnittenes: string | undefined;
	let abflugAbbrechen: (() => void) | undefined;
	let ankunft: ReturnType<typeof setTimeout> | undefined;
	let schiebe: HTMLElement;
	let tuetenbeobachter: ResizeObserver | undefined;

	const ziel = $derived.by((): Ziel => {
		const alle = orte();
		const finden = (land: string) => alle.find((ort) => ort.country === land);
		switch (reise.art) {
			case 'welt':
				return { art: 'welt', mitte: (finden(reise.mitte) ?? alle[0])?.position ?? NIRGENDS };
			case 'erdteil': {
				const { erdteil } = reise;
				return { art: 'erdteil', orte: alle.filter((ort) => ort.countryGroup === erdteil) };
			}
			case 'ort': {
				const ort = finden(reise.land);
				if (!ort) return { art: 'welt', mitte: NIRGENDS };
				const karten = kartenzahl(ort, hatPostkarte(ort.country));
				return { art: 'ort', ort, karten, istMischung: verwandte(ort).length > 0 };
			}
			default:
				return reise satisfies never;
		}
	});
	const zielart = $derived(ziel.art);
	const rahmen = $derived.by(nurVeraendertes(() => mass && rahmenFuer(ziel, mass)));
	const blick = $derived.by(nurVeraendertes(() => mass && blickAuf(ziel, mass)));
	const offen = $derived(ziel.art === 'ort' ? ziel.ort.country : undefined);
	const tueten = $derived.by(() => {
		const lagen = new Map<string, Punkt & { breite: number; hoehe: number; mal: number }>();
		if (!mass || !blick || !rahmen) return lagen;
		const fuss = FUSS * mass.rem;
		const schwimmendesHatVorrang =
			zielart === 'welt' && orte().some(({ country: land }) => istGrossregion(land));
		const gemessene = orte().flatMap((ort) => {
			const { country: land, position: stelle, box: kasten, beans: bohnen } = ort;
			const groesse = groessen.get(land);
			if (!groesse || bohnen.length === 0) return [];
			const mal = land === offen ? VERGROESSERT : 1;
			const istKlein = (kasten.bottom - kasten.top) * blick.k < KLEINES_LAND;
			const y = land === offen && istKlein ? kasten.top * blick.k : stelle.y * blick.k + fuss;
			const auf = { x: stelle.x * blick.k + blick.x, y: y + blick.y };
			const { breite, hoehe } = groesse;
			const tuete = { breite: breite * mal, hoehe: hoehe * mal, stelle: auf };
			const hatVorrang = schwimmendesHatVorrang && !hatFlaeche(ort);
			return [{ land, mal, ...tuete, istFest: land === offen, hatVorrang }];
		});
		const zeigtAlles = zielart === 'welt' && !istSchmal(mass);
		const halt = zielart === 'ort' ? 'oben' : zeigtAlles ? 'alle' : 'sichtbare';
		entzerren(gemessene, rahmen, halt).forEach((punkt, i) => {
			const tuete = gemessene[i];
			if (tuete) lagen.set(tuete.land, { ...tuete, ...punkt });
		});
		return lagen;
	});

	function losgehen() {
		clearTimeout(ankunft);
		istUnterwegs = true;
	}

	function ankommenIn(dauer: number) {
		losgehen();
		ankunft = setTimeout(() => (istUnterwegs = false), dauer);
	}

	function gleiten(neuerSchub: Punkt) {
		gleitet = !istRuhig();
		schub = neuerSchub;
		ankommenIn(gleitet ? FLUGZEIT : 0);
	}

	function fliegen(neue: Reise, neuerSchub = NIRGENDS) {
		const vorher = offen;
		gleiten(neuerSchub);
		reise = neue;
		if (offen === vorher) return;
		abflugBeenden();
		if (!gleitet) return;
		hebtAb = true;
		abflugAbbrechen = nachDemBild(async (vergangen) => {
			hebtAb = false;
			seitAbflug = vergangen;
			await tick();
			seitAbflug = 0;
		}, ABHEBEN);
	}

	function schliessen(mitte: string) {
		const davor = vorDemAntippen;
		vorDemAntippen = undefined;
		if (davor && mass && istSchmal(mass)) {
			fliegen(davor.reise, davor.schub);
			if (istImBild(mitte)) return;
			if (mitte === davor.land) {
				angeschnittenes = mitte;
				return;
			}
		}
		fliegen({ art: 'welt', mitte });
	}

	function abflugBeenden() {
		abflugAbbrechen?.();
		hebtAb = false;
	}

	function kastenVon(land: string): Kasten | undefined {
		const tuete = tueten.get(land);
		if (tuete) {
			const { x, y, breite, hoehe } = tuete;
			return { left: x - breite / 2, top: y - hoehe, right: x + breite / 2, bottom: y };
		}
		const stelle = orte().find((ort) => ort.country === land)?.position;
		if (!stelle || !blick) return;
		const [x, y] = [stelle.x * blick.k + blick.x, stelle.y * blick.k + blick.y];
		return {
			left: x - SCHRITT / 3,
			top: y - SCHRITT / 3,
			right: x + SCHRITT / 3,
			bottom: y + SCHRITT / 3
		};
	}

	function tuetenteileVon(land: string): Kasten[] {
		const tuete = tueten.get(land);
		const teile = groessen.get(land)?.teile;
		if (!tuete || !teile) return [];
		const { mal } = tuete;
		const [x, y] = [tuete.x - tuete.breite / 2, tuete.y - tuete.hoehe];
		return teile.map(({ left: links, top: oben, right: rechts, bottom: unten }) => ({
			left: x + links * mal,
			top: y + oben * mal,
			right: x + rechts * mal,
			bottom: y + unten * mal
		}));
	}

	function istImBild(land: string): boolean {
		const kasten = kastenVon(land);
		if (!kasten || !rahmen) return false;
		return liegtIn(kasten, {
			left: rahmen.left - schub.x,
			top: rahmen.top - schub.y,
			right: rahmen.right - schub.x,
			bottom: rahmen.bottom - schub.y
		});
	}

	function insBildRuecken(land: string) {
		const kasten = kastenVon(land);
		if (!kasten || !rahmen || istImBild(land)) return;
		gleiten({
			x: (rahmen.left + rahmen.right - kasten.left - kasten.right) / 2,
			y: (rahmen.top + rahmen.bottom - kasten.top - kasten.bottom) / 2
		});
	}

	function begrenzen({ x, y }: Punkt): Punkt {
		if (!blick || !rahmen) return NIRGENDS;
		const stellen = orte().map(({ position: stelle }) => stelle);
		const [xs, ys] = [stellen.map(({ x }) => x), stellen.map(({ y }) => y)];
		const mitteX = (rahmen.left + rahmen.right) / 2 - blick.x;
		const mitteY = (rahmen.top + rahmen.bottom) / 2 - blick.y;
		return {
			x: klemmen(x, mitteX - Math.max(...xs) * blick.k, mitteX - Math.min(...xs) * blick.k),
			y: klemmen(y, mitteY - Math.max(...ys) * blick.k, mitteY - Math.min(...ys) * blick.k)
		};
	}

	function bedienen(karte: HTMLElement, onantippen: (land: string) => void) {
		let griff: { zeiger: number; von: Punkt; schub: Punkt } | undefined;
		let getroffen: EventTarget | null = null;
		let gezogen = false;

		karte.tabIndex = 0;

		const antippen = (land: string) => {
			if (offen === undefined) vorDemAntippen = { land, reise, schub };
			onantippen(land);
		};
		const loslassen = ({ pointerId }: PointerEvent) => {
			if (griff?.zeiger !== pointerId) return;
			if (gezogen) ankommenIn(NACHZIEHEN);
			griff = undefined;
		};
		const aufraeumen = [
			on(karte, 'pointerdown', ({ pointerId, isPrimary, button, clientX, clientY, target }) => {
				if (!isPrimary || button !== 0) return;
				gezogen = false;
				getroffen = target;
				griff = { zeiger: pointerId, von: { x: clientX, y: clientY }, schub };
			}),
			on(karte, 'pointermove', (ereignis) => {
				const { pointerId, buttons, clientX, clientY } = ereignis;
				if (griff?.zeiger !== pointerId) return;
				if (buttons === 0) return loslassen(ereignis);
				const [dx, dy] = [clientX - griff.von.x, clientY - griff.von.y];
				if (!gezogen) {
					if (Math.hypot(dx, dy) < ZUGWEITE) return;
					gezogen = true;
					gleitet = false;
					losgehen();
					karte.setPointerCapture(pointerId);
					const { m41: x, m42: y } = new DOMMatrix(getComputedStyle(schiebe).transform);
					griff.schub = { x, y };
				}
				schub = begrenzen({ x: griff.schub.x + dx, y: griff.schub.y + dy });
			}),
			on(karte, 'pointerup', loslassen),
			on(karte, 'pointercancel', loslassen),
			on(karte, 'click', ({ detail, target }) => {
				const mitZeiger = detail > 0;
				if (mitZeiger && gezogen) return;
				const land = landVon(mitZeiger ? getroffen : target);
				if (land) antippen(land);
			}),
			on(karte, 'keydown', (ereignis) => {
				const { key, target, altKey, ctrlKey, metaKey } = ereignis;
				if (altKey || ctrlKey || metaKey) return;
				const pfeil = PFEILE[key];
				if (pfeil) {
					ereignis.preventDefault();
					gleiten(begrenzen({ x: schub.x + pfeil.x, y: schub.y + pfeil.y }));
				}
				if (!['Enter', ' '].includes(key) || !(target instanceof SVGElement)) return;
				ereignis.preventDefault();
				const land = landVon(target);
				if (land) antippen(land);
			}),
			on(karte, 'focusin', ({ target }) => {
				const land = landVon(target);
				const bleibtAngeschnitten = land === angeschnittenes;
				angeschnittenes = undefined;
				if (bleibtAngeschnitten) return;
				if (land && target instanceof Element && target.matches(':focus-visible')) {
					insBildRuecken(land);
				}
			})
		];
		return () => aufraeumen.forEach((loesen) => loesen());
	}

	return {
		get blick() {
			return blick;
		},
		get rahmen() {
			return rahmen;
		},
		get schub() {
			return schub;
		},
		get gleitet() {
			return gleitet;
		},
		get istUnterwegs() {
			return istUnterwegs || !mass;
		},
		get hebtAb() {
			return hebtAb;
		},
		get seitAbflug() {
			return seitAbflug;
		},
		get offen() {
			return offen;
		},
		get hatLandVerloren() {
			return reise.art === 'ort' && offen === undefined;
		},
		get tueten() {
			return tueten;
		},
		fliegen,
		schliessen,
		zeigen(land: string) {
			gleitet = false;
			reise = { art: 'welt', mitte: land };
		},
		istImBild,
		kastenVon,
		tuetenteileVon,
		bedienen,
		schieben(element: HTMLElement) {
			schiebe = element;
		},
		vermessen(feld: HTMLElement) {
			const messen = () => {
				const neues = {
					breite: feld.clientWidth,
					hoehe: feld.clientHeight,
					kopf: feld.offsetTop,
					rem: parseFloat(getComputedStyle(document.documentElement).fontSize)
				};
				if (JSON.stringify(neues) === JSON.stringify(mass)) return;
				gleitet = false;
				abflugBeenden();
				if (neues.breite !== mass?.breite) vorDemAntippen = undefined;
				mass = neues;
			};
			untrack(messen);
			const beobachter = new ResizeObserver(messen);
			beobachter.observe(feld);
			return () => beobachter.disconnect();
		},
		tueteVermessen(tuete: HTMLElement) {
			tuetenbeobachter ??= new ResizeObserver((eintraege) => {
				for (const { target } of eintraege) groesseMerken(target);
			});
			untrack(() => groesseMerken(tuete));
			tuetenbeobachter.observe(tuete, { box: 'border-box' });
			return () => tuetenbeobachter?.unobserve(tuete);
		}
	};

	function groesseMerken(tuete: Element) {
		const land = landVon(tuete);
		if (!land || !(tuete instanceof HTMLElement)) return;
		const { offsetWidth: breite, offsetHeight: hoehe } = tuete;
		const bisher = groessen.get(land);
		if (bisher?.breite === breite && bisher.hoehe === hoehe) return;
		groessen.set(land, { breite, hoehe, teile: teileVon(tuete) });
	}
}

function nurVeraendertes<Wert>(berechnen: () => Wert): () => Wert {
	let bisher: { wert: Wert } | undefined;
	return () => {
		const wert = berechnen();
		if (JSON.stringify(wert) !== JSON.stringify(bisher?.wert)) bisher = { wert };
		return bisher?.wert ?? wert;
	};
}

function teileVon(tuete: HTMLElement): Kasten[] {
	const { offsetWidth: rechts, offsetHeight: unten } = tuete;
	if (tuete.matches(':has(.floss, .ring)'))
		return [{ left: 0, top: 0, right: rechts, bottom: unten }];
	return Array.from(tuete.querySelectorAll<HTMLElement>(':scope > *'), (teil) => {
		const { offsetLeft: links, offsetTop: oben, offsetWidth: breite, offsetHeight: hoehe } = teil;
		const [von, bis] = teil.matches('.gestapelt')
			? BREITE_DES_STAPELS
			: teil.matches('.bild')
				? BREITE_DER_TUETE
				: [0, 1];
		return {
			left: links + breite * von,
			top: oben,
			right: links + breite * bis,
			bottom: oben + hoehe
		};
	});
}

export function nachDemBild(tun: (vergangen: number) => void, warten = 0): () => void {
	let wecker: ReturnType<typeof setTimeout> | undefined;
	const bild = requestAnimationFrame((gezeichnet) => {
		wecker = setTimeout(() => tun(performance.now() - gezeichnet), warten);
	});
	return () => {
		cancelAnimationFrame(bild);
		clearTimeout(wecker);
	};
}

export function hatFlaeche({ country: land }: MapSpot): boolean {
	return land !== TREIBGUT && !istGrossregion(land);
}

export function verwandte({ country: land, beans: bohnen }: MapSpot): string[] {
	const laender = new Set(bohnen.flatMap(({ origin: herkunft }) => herkunft));
	laender.delete(land);
	return [...laender];
}

function landVon(ziel: EventTarget | null): string | undefined {
	if (!(ziel instanceof Element)) return;
	return ziel.closest('[data-land]')?.getAttribute('data-land') ?? undefined;
}

function klemmen(wert: number, kleinster: number, groesster: number): number {
	return Math.min(groesster + SPIELRAUM, Math.max(kleinster - SPIELRAUM, wert));
}
