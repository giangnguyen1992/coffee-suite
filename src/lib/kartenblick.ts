import type { Ort } from './server/bohnenkatalog/index.ts';

export type Punkt = Ort['stelle'];
export type Kasten = Ort['kasten'];
export type Blick = Punkt & { k: number };
export type Mass = { breite: number; hoehe: number; kopf: number; rem: number };
export type Ziel =
	| { art: 'welt'; mitte: Punkt }
	| { art: 'erdteil'; orte: Ort[] }
	| { art: 'ort'; ort: Ort; istMischung: boolean };
export type Tuete = { breite: number; hoehe: number; stelle: Punkt; istFest: boolean };

const SCHMAL = 700;
const WELT = { breite: 790, hoehe: 300, mitte: { x: 515, y: 240 } };
const HANDYHOEHE = 400;
const TAFELANTEIL = 0.58;
const LUFT = 5;
const BERUEHRUNG = 0.01;
const NAH = 20;
const TAUSCHRUNDEN = 2;
const UEBERALL = { links: -Infinity, oben: -Infinity, rechts: Infinity, unten: Infinity };

export const istSchmal = ({ breite }: Mass) => breite < SCHMAL;

export function tafelbreite(anzahl: number): number {
	return anzahl > 2 ? 40 : anzahl > 1 ? 32.75 : 20;
}

export function rahmenFuer(ziel: Ziel, mass: Mass): Kasten {
	const { breite, hoehe, kopf, rem } = mass;
	const rahmen = { links: 0, oben: 0, rechts: breite, unten: hoehe };
	if (istSchmal(mass)) {
		const frei = ziel.art === 'ort' ? (hoehe + kopf) * (1 - TAFELANTEIL) - kopf : hoehe - 5 * rem;
		return { ...rahmen, unten: frei };
	}
	if (ziel.art !== 'ort') return rahmen;
	const tafel = Math.min(tafelbreite(ziel.ort.bohnen.length) * rem, breite - 21 * rem);
	return { ...rahmen, rechts: breite - tafel - 1.5 * rem };
}

export function blickAuf(ziel: Ziel, mass: Mass): Blick {
	const rahmen = rahmenFuer(ziel, mass);
	const [breite, hoehe] = [rahmen.rechts - rahmen.links, rahmen.unten - rahmen.oben];
	const schmal = istSchmal(mass);
	const weltgroesse = schmal
		? mass.hoehe / HANDYHOEHE
		: Math.min(breite / WELT.breite, hoehe / WELT.hoehe);
	const zentrieren = (k: number, mitte: Punkt, tiefe = 0.5): Blick => ({
		k,
		x: breite / 2 - mitte.x * k,
		y: hoehe * tiefe - mitte.y * k
	});
	switch (ziel.art) {
		case 'welt':
			return zentrieren(weltgroesse, schmal ? ziel.mitte : WELT.mitte);
		case 'erdteil': {
			const kasten = umfassen(ziel.orte.map((ort) => ort.kasten));
			return zentrieren(Math.min(weltgroesse, passend(kasten, breite, hoehe)), mitteVon(kasten));
		}
		case 'ort': {
			const naechste = (schmal ? 4.5 : 6) * (ziel.istMischung ? 0.6 : 1);
			const { kasten } = ziel.ort;
			return zentrieren(
				Math.min(naechste, passend(kasten, breite * 0.88, hoehe * 0.72)),
				mitteVon(kasten),
				0.58
			);
		}
		default:
			return ziel satisfies never;
	}
}

function umfassen(kaesten: Kasten[]): Kasten {
	return {
		links: Math.min(...kaesten.map(({ links }) => links)),
		oben: Math.min(...kaesten.map(({ oben }) => oben)),
		rechts: Math.max(...kaesten.map(({ rechts }) => rechts)),
		unten: Math.max(...kaesten.map(({ unten }) => unten))
	};
}

export function liegtIn({ links, oben, rechts, unten }: Kasten, aussen: Kasten): boolean {
	return (
		links >= aussen.links && oben >= aussen.oben && rechts <= aussen.rechts && unten <= aussen.unten
	);
}

export type Halt = 'oben' | 'sichtbare' | 'alle';

export function entzerren(tueten: Tuete[], rahmen: Kasten, halt: Halt): Punkt[] {
	const plaetze = new Map<Tuete, Punkt>();
	const grenzenVon = ({ istFest, stelle: { x, y } }: Tuete) => {
		const istImRahmen = liegtIn({ links: x, oben: y, rechts: x, unten: y }, rahmen);
		if (istFest || halt === 'alle') return rahmen;
		if (!istImRahmen) return UEBERALL;
		return halt === 'oben' ? { ...UEBERALL, oben: rahmen.oben } : rahmen;
	};
	const setzen = (tuete: Tuete, grenzen: Kasten) => {
		const belegt = [...plaetze].map(([andere, platz]) => kastenDer(andere, platz, LUFT));
		return freierPlatz(tuete, belegt, grenzen);
	};

	for (const tuete of tueten.toSorted((a, b) => gedraenge(b, tueten) - gedraenge(a, tueten))) {
		const platz = setzen(tuete, grenzenVon(tuete)) ?? setzen(tuete, UEBERALL);
		plaetze.set(tuete, platz ?? tuete.stelle);
	}

	const last = (tuete: Tuete) => abstand(tuete.stelle, plaetze.get(tuete) ?? tuete.stelle) ** 2;
	const bewegliche = tueten.filter(({ istFest }) => !istFest);
	for (let runde = 0; runde < TAUSCHRUNDEN; runde++) {
		for (const a of bewegliche) {
			for (const b of bewegliche) {
				const [platzA, platzB] = [plaetze.get(a), plaetze.get(b)];
				if (a === b || !platzA || !platzB || abstand(a.stelle, platzB) ** 2 >= last(a)) continue;
				const bisher = last(a) + last(b);
				plaetze.delete(a);
				plaetze.delete(b);
				const neuA = setzen(a, grenzenVon(a));
				if (neuA) plaetze.set(a, neuA);
				const neuB = neuA && setzen(b, grenzenVon(b));
				if (neuB) plaetze.set(b, neuB);
				if (neuB && last(a) + last(b) < bisher - 1) continue;
				plaetze.set(a, platzA);
				plaetze.set(b, platzB);
			}
		}
	}
	return tueten.map((tuete) => plaetze.get(tuete) ?? tuete.stelle);
}

function gedraenge({ stelle, istFest }: Tuete, tueten: Tuete[]): number {
	if (istFest) return Infinity;
	return tueten.reduce((summe, andere) => summe + 1 / (NAH + abstand(stelle, andere.stelle)), 0);
}

function freierPlatz(tuete: Tuete, belegt: Kasten[], grenzen: Kasten): Punkt | undefined {
	const { breite, hoehe, stelle } = tuete;
	const halbe = breite / 2;
	const waagerecht = { von: grenzen.links + halbe + LUFT, bis: grenzen.rechts - halbe - LUFT };
	const senkrecht = { von: grenzen.oben + hoehe + LUFT, bis: grenzen.unten - LUFT };
	const xs = [stelle.x, ...belegt.flatMap(({ links, rechts }) => [links - halbe, rechts + halbe])];
	const ys = [stelle.y, ...belegt.flatMap(({ oben, unten }) => [oben, unten + hoehe])];
	const zeilen = einpassen(ys, senkrecht);
	let naechster: Punkt | undefined;
	let weite = Infinity;
	for (const x of einpassen(xs, waagerecht)) {
		if (Math.abs(x - stelle.x) >= weite) break;
		for (const y of zeilen) {
			const punkt = { x, y };
			if (abstand(punkt, stelle) >= weite) break;
			const kasten = kastenDer(tuete, punkt, -BERUEHRUNG);
			if (belegt.some((andere) => schneidet(kasten, andere))) continue;
			naechster = punkt;
			weite = abstand(punkt, stelle);
		}
	}
	return naechster;
}

function einpassen(werte: number[], { von, bis }: { von: number; bis: number }): number[] {
	const [eigener = von, ...uebrige] = werte;
	const erster = Math.max(von, Math.min(bis, eigener));
	return [erster, ...uebrige.filter((wert) => wert >= von && wert <= bis)].sort(
		(a, b) => Math.abs(a - eigener) - Math.abs(b - eigener)
	);
}

function kastenDer({ breite, hoehe }: Tuete, { x, y }: Punkt, luft: number): Kasten {
	const halbe = breite / 2;
	return {
		links: x - halbe - luft,
		oben: y - hoehe - luft,
		rechts: x + halbe + luft,
		unten: y + luft
	};
}

export function schneidet(a: Kasten, b: Kasten): boolean {
	return a.links < b.rechts && a.rechts > b.links && a.oben < b.unten && a.unten > b.oben;
}

export function abstand(a: Punkt, b: Punkt): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

function mitteVon({ links, oben, rechts, unten }: Kasten): Punkt {
	return { x: (links + rechts) / 2, y: (oben + unten) / 2 };
}

function passend({ links, oben, rechts, unten }: Kasten, breite: number, hoehe: number): number {
	return Math.min(breite / (rechts - links), hoehe / (unten - oben));
}
