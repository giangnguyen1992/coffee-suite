import type { MapSpot } from './server/beanCatalog/index.ts';

export type Punkt = MapSpot['position'];
export type Kasten = MapSpot['box'];
export type Blick = Punkt & { k: number };
export type Mass = { breite: number; hoehe: number; kopf: number; rem: number };
export type Ziel =
	| { art: 'welt'; mitte: Punkt }
	| { art: 'erdteil'; orte: MapSpot[] }
	| { art: 'ort'; ort: MapSpot; karten: number; istMischung: boolean };
export type Tuete = {
	breite: number;
	hoehe: number;
	stelle: Punkt;
	istFest: boolean;
	hatVorrang: boolean;
};

const SCHMAL = 700;
const WELT = { breite: 790, hoehe: 300, mitte: { x: 515, y: 240 } };
const HANDYHOEHE = 400;
const TAFELANTEIL = 0.58;
export const GROESSTER_ZOOM = 6;
const LUFT = 5;
const BERUEHRUNG = 0.01;
const NAH = 20;
const TAUSCHRUNDEN = 2;
const UEBERALL = { left: -Infinity, top: -Infinity, right: Infinity, bottom: Infinity };

export const istSchmal = ({ breite }: Mass) => breite < SCHMAL;

export function kartenzahl({ beans: bohnen }: MapSpot, hatPostkarte: boolean): number {
	return bohnen.length + (hatPostkarte ? 1 : 0);
}

export function tafelbreite(anzahl: number): number {
	return anzahl > 2 ? 40 : anzahl > 1 ? 32.75 : 20;
}

export function rahmenFuer(ziel: Ziel, mass: Mass): Kasten {
	const { breite, hoehe, kopf, rem } = mass;
	const rahmen = { left: 0, top: 0, right: breite, bottom: hoehe };
	if (istSchmal(mass)) {
		const frei = ziel.art === 'ort' ? (hoehe + kopf) * (1 - TAFELANTEIL) - kopf : hoehe - 5 * rem;
		return { ...rahmen, bottom: frei };
	}
	if (ziel.art !== 'ort') return rahmen;
	const tafel = Math.min(tafelbreite(ziel.karten) * rem, breite - 21 * rem);
	return { ...rahmen, right: breite - tafel - 1.5 * rem };
}

export function blickAuf(ziel: Ziel, mass: Mass): Blick {
	const rahmen = rahmenFuer(ziel, mass);
	const [breite, hoehe] = [rahmen.right - rahmen.left, rahmen.bottom - rahmen.top];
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
			const kasten = umfassen(ziel.orte.map((ort) => ort.box));
			return zentrieren(Math.min(weltgroesse, passend(kasten, breite, hoehe)), mitteVon(kasten));
		}
		case 'ort': {
			const naechste = (schmal ? 4.5 : GROESSTER_ZOOM) * (ziel.istMischung ? 0.6 : 1);
			const { box: kasten } = ziel.ort;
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
		left: Math.min(...kaesten.map(({ left: links }) => links)),
		top: Math.min(...kaesten.map(({ top: oben }) => oben)),
		right: Math.max(...kaesten.map(({ right: rechts }) => rechts)),
		bottom: Math.max(...kaesten.map(({ bottom: unten }) => unten))
	};
}

export function liegtIn(
	{ left: links, top: oben, right: rechts, bottom: unten }: Kasten,
	aussen: Kasten
): boolean {
	return (
		links >= aussen.left && oben >= aussen.top && rechts <= aussen.right && unten <= aussen.bottom
	);
}

export type Halt = 'oben' | 'sichtbare' | 'alle';

export function entzerren(tueten: Tuete[], rahmen: Kasten, halt: Halt): Punkt[] {
	const plaetze = new Map<Tuete, { platz: Punkt; belegt: Kasten }>();
	const grenzenVon = ({ istFest, hatVorrang, stelle: { x, y } }: Tuete) => {
		const istImRahmen = liegtIn({ left: x, top: y, right: x, bottom: y }, rahmen);
		if (istFest || halt === 'alle') return rahmen;
		if (hatVorrang || !istImRahmen) return UEBERALL;
		return halt === 'oben' ? { ...UEBERALL, top: rahmen.top } : rahmen;
	};
	const belegen = (tuete: Tuete, platz: Punkt) =>
		plaetze.set(tuete, { platz, belegt: kastenDer(tuete, platz, LUFT) });
	const freienFinden = (tuete: Tuete, grenzen: Kasten, naeherAls = Infinity) => {
		const belegt = Array.from(plaetze.values(), (platziert) => platziert.belegt);
		return freierPlatz(tuete, belegt, grenzen, naeherAls);
	};

	const nachGedraenge = tueten
		.map((tuete) => ({ tuete, enge: gedraenge(tuete, tueten) }))
		.sort((a, b) => b.enge - a.enge);
	for (const { tuete } of nachGedraenge) {
		const platz = freienFinden(tuete, grenzenVon(tuete)) ?? freienFinden(tuete, UEBERALL);
		belegen(tuete, platz ?? tuete.stelle);
	}

	const last = (tuete: Tuete, platz: Punkt) => abstand(tuete.stelle, platz) ** 2;
	const bewegliche = tueten.filter(({ istFest, hatVorrang }) => !istFest && !hatVorrang);
	for (let runde = 0; runde < TAUSCHRUNDEN; runde++) {
		for (const a of bewegliche) {
			for (const b of bewegliche) {
				const [altA, altB] = [plaetze.get(a), plaetze.get(b)];
				if (a === b || !altA || !altB) continue;
				const lastA = last(a, altA.platz);
				if (last(a, altB.platz) >= lastA) continue;
				const besserAls = lastA + last(b, altB.platz) - 1;
				plaetze.delete(a);
				plaetze.delete(b);
				const neuA = freienFinden(a, grenzenVon(a), Math.sqrt(Math.max(0, besserAls)));
				if (neuA) {
					belegen(a, neuA);
					const neuB = freienFinden(
						b,
						grenzenVon(b),
						Math.sqrt(Math.max(0, besserAls - last(a, neuA)))
					);
					if (neuB) {
						belegen(b, neuB);
						continue;
					}
				}
				plaetze.set(a, altA);
				plaetze.set(b, altB);
			}
		}
	}
	return tueten.map((tuete) => plaetze.get(tuete)?.platz ?? tuete.stelle);
}

function gedraenge({ stelle, istFest, hatVorrang }: Tuete, tueten: Tuete[]): number {
	if (istFest || hatVorrang) return Infinity;
	return tueten.reduce((summe, andere) => summe + 1 / (NAH + abstand(stelle, andere.stelle)), 0);
}

function freierPlatz(
	tuete: Tuete,
	belegt: Kasten[],
	grenzen: Kasten,
	naeherAls: number
): Punkt | undefined {
	const { breite, hoehe, stelle } = tuete;
	const halbe = breite / 2;
	const waagerecht = { von: grenzen.left + halbe + LUFT, bis: grenzen.right - halbe - LUFT };
	const senkrecht = { von: grenzen.top + hoehe + LUFT, bis: grenzen.bottom - LUFT };
	const xs = [
		stelle.x,
		...belegt.flatMap(({ left: links, right: rechts }) => [links - halbe, rechts + halbe])
	];
	const ys = [stelle.y, ...belegt.flatMap(({ top: oben, bottom: unten }) => [oben, unten + hoehe])];
	const zeilen = einpassen(ys, senkrecht, naeherAls);
	let naechster: Punkt | undefined;
	let weite = naeherAls;
	for (const x of einpassen(xs, waagerecht, naeherAls)) {
		if (Math.abs(x - stelle.x) >= weite) break;
		const spalte = kastenDer(tuete, { x, y: 0 }, -BERUEHRUNG);
		const imWeg = belegt.filter(
			({ left: links, right: rechts }) => spalte.left < rechts && spalte.right > links
		);
		for (const y of zeilen) {
			const punkt = { x, y };
			if (abstand(punkt, stelle) >= weite) break;
			if (
				imWeg.some(
					({ top: oben, bottom: unten }) => spalte.top + y < unten && spalte.bottom + y > oben
				)
			) {
				continue;
			}
			naechster = punkt;
			weite = abstand(punkt, stelle);
		}
	}
	return naechster;
}

function einpassen(
	werte: number[],
	{ von, bis }: { von: number; bis: number },
	naeherAls: number
): number[] {
	const [eigener = von, ...uebrige] = werte;
	const erster = Math.max(von, Math.min(bis, eigener));
	const passende = uebrige.filter(
		(wert) => wert >= von && wert <= bis && Math.abs(wert - eigener) < naeherAls
	);
	return [erster, ...passende].sort((a, b) => Math.abs(a - eigener) - Math.abs(b - eigener));
}

function kastenDer({ breite, hoehe }: Tuete, { x, y }: Punkt, luft: number): Kasten {
	const halbe = breite / 2;
	return {
		left: x - halbe - luft,
		top: y - hoehe - luft,
		right: x + halbe + luft,
		bottom: y + luft
	};
}

export function schneidet(a: Kasten, b: Kasten): boolean {
	return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

export function abstand(a: Punkt, b: Punkt): number {
	return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);
}

function mitteVon({ left: links, top: oben, right: rechts, bottom: unten }: Kasten): Punkt {
	return { x: (links + rechts) / 2, y: (oben + unten) / 2 };
}

function passend(
	{ left: links, top: oben, right: rechts, bottom: unten }: Kasten,
	breite: number,
	hoehe: number
): number {
	return Math.min(breite / (rechts - links), hoehe / (unten - oben));
}
