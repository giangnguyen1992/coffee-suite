import type { Position } from './server/taste/index.ts';

export type Ort = { x: number; y: number };
export type Kasten = { links: number; oben: number; rechts: number; unten: number };
export type Masse = {
	breite: number;
	hoehe: number;
	punkt: number;
	schrift: string;
	karte: Kasten;
	achsen: Kasten[];
};
export type Seite = 'oben' | 'unten';
type Schild = { ort: Ort; anteil: number; breite: number; hoehe: number; punkt: number };

const HOECHSTENS_GERUECKT = 0.04;
const SCHRITTE = 40;
const HOCH_ZU_BREIT = 1.3;
const LUFT = 1;

export function ortVon(
	{ fruity: fruchtig, bold: kraeftig }: Position,
	{ breite, hoehe }: Masse
): Ort {
	return { x: fruchtig * breite, y: (1 - kraeftig) * hoehe };
}

export function auseinanderruecken(orte: Ort[], { breite, punkt }: Masse): Ort[] {
	const hoechstens = breite * HOECHSTENS_GERUECKT;
	const abstand = Math.min(punkt * 0.8, hoechstens * 1.5);
	const paare = orte.map((ort, i) => ({
		ort,
		neuer: { x: ort.x + Math.cos(i * 2.4) / 100, y: ort.y + Math.sin(i * 2.4) / 100 }
	}));
	for (let schritt = 0; schritt < SCHRITTE; schritt++) {
		for (const [i, { neuer: a }] of paare.entries()) {
			for (const { neuer: b } of paare.slice(i + 1)) {
				const [x, y] = [b.x - a.x, b.y - a.y];
				const weite = Math.hypot(x, y);
				if (weite >= abstand || weite === 0) continue;
				const schub = (abstand - weite) / 2 / weite;
				a.x -= x * schub;
				a.y -= y * schub;
				b.x += x * schub;
				b.y += y * schub;
			}
		}
		for (const { ort, neuer } of paare) {
			const weite = Math.hypot(neuer.x - ort.x, neuer.y - ort.y);
			if (weite <= hoechstens) continue;
			neuer.x = ort.x + ((neuer.x - ort.x) * hoechstens) / weite;
			neuer.y = ort.y + ((neuer.y - ort.y) * hoechstens) / weite;
		}
	}
	return paare.map(({ neuer }) => neuer);
}

export function punktkasten({ x, y }: Ort, punkt: number): Kasten {
	const [breit, hoch] = [punkt / 2, (punkt * HOCH_ZU_BREIT) / 2];
	return { links: x - breit, oben: y - hoch, rechts: x + breit, unten: y + hoch };
}

export function ueberlappen(a: Kasten, b: Kasten): boolean {
	return a.links < b.rechts && b.links < a.rechts && a.oben < b.unten && b.oben < a.unten;
}

export function liegtIn(innen: Kasten, aussen: Kasten): boolean {
	return (
		innen.links >= aussen.links &&
		innen.oben >= aussen.oben &&
		innen.rechts <= aussen.rechts &&
		innen.unten <= aussen.unten
	);
}

export function namenVerteilen(
	schilder: Schild[],
	{ gewaehlter, hindernisse, karte }: { gewaehlter: number; hindernisse: Kasten[]; karte: Kasten }
): (Seite | null)[] {
	const punkte = schilder.map(({ ort, punkt }) => punktkasten(ort, punkt));
	const moegliche = schilder.map((schild, i) => {
		const fremde = [...hindernisse, ...punkte.filter((_, j) => j !== i)];
		return (['unten', 'oben'] as const).map((seite) => {
			const kasten = namenskasten(schild, seite);
			const stoesse = fremde.filter((fremder) => ueberlappen(kasten, fremder)).length;
			return { seite, kasten, stoesse: liegtIn(kasten, karte) ? stoesse : Infinity };
		});
	});
	const [fester] = moegliche[gewaehlter]?.toSorted((a, b) => a.stoesse - b.stoesse) ?? [];
	const freie = moegliche.map((seiten, i) =>
		i === gewaehlter ? [] : seiten.filter(({ stoesse }) => stoesse === 0)
	);
	const verteilte = besteVerteilung(freie, fester ? [fester.kasten] : []);
	return verteilte.map((seite, i) => (i === gewaehlter ? (fester?.seite ?? null) : seite));
}

function besteVerteilung(
	[erster, ...weitere]: { seite: Seite; kasten: Kasten }[][],
	belegt: Kasten[]
): (Seite | null)[] {
	if (!erster) return [];
	let beste: (Seite | null)[] = [];
	let meiste = -1;
	for (const wahl of [...erster, null]) {
		if (wahl && belegt.some((kasten) => ueberlappen(kasten, wahl.kasten))) continue;
		const rest = besteVerteilung(weitere, wahl ? [...belegt, wahl.kasten] : belegt);
		const verteilung = [wahl?.seite ?? null, ...rest];
		const stehende = verteilung.filter(Boolean).length;
		if (stehende > meiste) [beste, meiste] = [verteilung, stehende];
		if (stehende === weitere.length + 1) break;
	}
	return beste;
}

function namenskasten({ ort, anteil, breite, hoehe, punkt }: Schild, seite: Seite): Kasten {
	const { oben, unten } = punktkasten(ort, punkt);
	const links = ort.x - anteil * breite;
	const anfang = seite === 'unten' ? unten + LUFT : oben - LUFT - hoehe;
	return { links, oben: anfang, rechts: links + breite, unten: anfang + hoehe };
}
