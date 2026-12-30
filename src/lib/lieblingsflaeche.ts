import { liegenNahBeieinander } from './geschmackssaetze.ts';
import {
	liegtIn,
	punktkasten,
	ueberlappen,
	type Kasten,
	type Masse,
	type Ort
} from './kartenlage.ts';
import type { Position, RebuyVerdict } from './server/taste/index.ts';

type Bohne = { bohneId: number; stelle: Position; kaufurteil: RebuyVerdict; ort: Ort };
type Kante = { von: Ort; bis: Ort };
export type Flaeche = { bohneIds: number[]; pfad: string; mitte: Ort; schild: Kasten | null };

const RASTER = 60;
const SCHILDHOEHE = 0.21;

export function flaechenZeichnen(ecken: number[][], bohnen: Bohne[], masse: Masse): Flaeche[] {
	const flaechen: Flaeche[] = [];
	for (const bohneIds of ecken) {
		const eigene = bohnen.filter(({ bohneId }) => bohneIds.includes(bohneId));
		const fremde = bohnen.filter(
			({ bohneId, kaufurteil }) => kaufurteil === 'immer-wieder' && !bohneIds.includes(bohneId)
		);
		const linien = umranden(eigene, fremde, masse);
		const vergeben = flaechen.flatMap(({ schild }) => schild ?? []);
		flaechen.push({
			bohneIds,
			pfad: linien.map(alsPfad).join(''),
			mitte: {
				x: mittel(eigene.map(({ ort }) => ort.x)),
				y: mittel(eigene.map(({ ort }) => ort.y))
			},
			schild: schildAufhaengen(linien.flat(), { eigene, bohnen, vergeben }, masse)
		});
	}
	return flaechen;
}

function umranden(eigene: Bohne[], fremde: Bohne[], { breite, punkt }: Masse): Ort[][] {
	const rand = Math.max(breite * 0.05, punkt / 2 + 8);
	const kanten = eigene.flatMap((eine, i) =>
		eigene
			.slice(i + 1)
			.filter((andere) => liegenNahBeieinander(eine.stelle, andere.stelle))
			.map((andere): Kante => ({ von: eine.ort, bis: andere.ort }))
	);
	const naechsterAuf = (ort: Ort) => {
		const orte = kanten.map((kante) => lot(ort, kante));
		return orte.reduce((a, b) => (weite(ort, b) < weite(ort, a) ? b : a), orte[0] ?? ort);
	};
	const schnitte = fremde.map(({ ort }) => {
		const naechster = naechsterAuf(ort);
		const entfernt = weite(ort, naechster) || 1;
		const weiter = Math.max(0, rand - entfernt) / entfernt;
		const bis = {
			x: ort.x + (ort.x - naechster.x) * weiter,
			y: ort.y + (ort.y - naechster.y) * weiter
		};
		const zurBohne = Math.min(...eigene.map((eine) => weite(ort, eine.ort)));
		return { kante: { von: ort, bis }, frei: Math.min(punkt / 2 + 6, zurBohne / 2) };
	});
	const tiefe = (ort: Ort) =>
		Math.min(
			rand - weite(ort, naechsterAuf(ort)),
			...schnitte.map(({ kante, frei }) => weite(ort, lot(ort, kante)) - frei)
		);
	const linien = hoehenlinien(tiefe, umfassen(eigene, rand * 1.5), breite / RASTER);
	return linien.filter((linie) => inhalt(linie) > rand ** 2);
}

function hoehenlinien(
	tiefe: (ort: Ort) => number,
	{ links, oben, rechts, unten }: Kasten,
	schritt: number
): Ort[][] {
	const spalten = Math.ceil((rechts - links) / schritt) + 1;
	const zeilen = Math.ceil((unten - oben) / schritt) + 1;
	const knoten = Array.from({ length: spalten * zeilen }, (_, nummer) => {
		const x = links + (nummer % spalten) * schritt;
		const y = oben + Math.floor(nummer / spalten) * schritt;
		return { nummer, x, y, tief: tiefe({ x, y }) };
	});
	const strecken = new Map<string, { ort: Ort; weiter: string }>();
	for (const { nummer } of knoten) {
		const reihum = [nummer, nummer + 1, nummer + spalten + 1, nummer + spalten];
		if ((nummer + 1) % spalten === 0 || nummer + spalten >= knoten.length) continue;
		const uebergaenge = reihum.flatMap((eine, i) => {
			const [a, b] = [knoten[eine], knoten[reihum[(i + 1) % 4] ?? 0]];
			if (!a || !b || a.tief > 0 === b.tief > 0) return [];
			const weg = a.tief / (a.tief - b.tief);
			const ort = { x: a.x + (b.x - a.x) * weg, y: a.y + (b.y - a.y) * weg };
			const kennung = [a.nummer, b.nummer].sort((c, d) => c - d).join('-');
			return { ort, kennung, gehtHinaus: a.tief > 0 };
		});
		const hinein = uebergaenge.filter(({ gehtHinaus }) => !gehtHinaus);
		uebergaenge
			.filter(({ gehtHinaus }) => gehtHinaus)
			.forEach(({ ort, kennung }, i) => {
				strecken.set(kennung, { ort, weiter: hinein[i]?.kennung ?? '' });
			});
	}
	const linien: Ort[][] = [];
	for (const anfang of strecken.keys()) {
		const linie: Ort[] = [];
		let kennung = anfang;
		for (let strecke = strecken.get(kennung); strecke; strecke = strecken.get(kennung)) {
			strecken.delete(kennung);
			linie.push(strecke.ort);
			kennung = strecke.weiter;
		}
		linien.push(linie);
	}
	return linien;
}

function alsPfad(linie: Ort[]): string {
	const punkte = linie.map((ort, i) => {
		const { x, y } = linie[(i + 1) % linie.length] ?? ort;
		const mitte = `${((ort.x + x) / 2).toFixed(1)} ${((ort.y + y) / 2).toFixed(1)}`;
		return { mitte, bogen: `Q${ort.x.toFixed(1)} ${ort.y.toFixed(1)} ${mitte}` };
	});
	return `M${punkte.at(-1)?.mitte}${punkte.map(({ bogen }) => bogen).join('')}Z`;
}

function schildAufhaengen(
	linie: Ort[],
	{ eigene, bohnen, vergeben }: { eigene: Bohne[]; bohnen: Bohne[]; vergeben: Kasten[] },
	{ breite, punkt, karte, achsen }: Masse
): Kasten | null {
	const breit = Math.max(112, Math.min(176, breite * 0.2));
	const hoch = breit * SCHILDHOEHE;
	const { links, oben, rechts, unten } = umfassen(linie.map((ort) => ({ ort })));
	const mitte = (links + rechts - breit) / 2;
	const punkte = bohnen.map(({ ort }) => punktkasten(ort, punkt));
	const wichtige = [...eigene.map(({ ort }) => punktkasten(ort, punkt)), ...achsen];
	const zeilen = [0, 0.3, 0.6, 1].flatMap((weg) => [
		{ y: oben - hoch * (0.7 + weg), weg },
		{ y: unten - hoch * (0.3 - weg), weg: weg + 0.1 }
	]);
	const plaetze = zeilen.flatMap(({ y, weg }) =>
		[0, -0.2, 0.2, -0.4, 0.4, -0.6, 0.6, -0.8, 0.8].map((seitlich) => {
			const wunsch = mitte + breit * seitlich;
			const x = Math.max(karte.links + 8, Math.min(karte.rechts - breit - 8, wunsch));
			const kasten = { links: x, oben: y, rechts: x + breit, unten: y + hoch };
			const stoesse = (dinge: Kasten[]) =>
				dinge.filter((eines) => ueberlappen(kasten, eines)).length;
			const verdeckt = stoesse(punkte) + stoesse(wichtige) * bohnen.length;
			return { kasten, stoesse: verdeckt + (weg + Math.abs(seitlich)) / 2 };
		})
	);
	const freie = plaetze.filter(
		({ kasten }) =>
			liegtIn(kasten, karte) && !vergeben.some((anderer) => ueberlappen(kasten, anderer))
	);
	return freie.sort((a, b) => a.stoesse - b.stoesse)[0]?.kasten ?? null;
}

function umfassen(orte: { ort: Ort }[], rand = 0): Kasten {
	const [x, y] = [orte.map(({ ort }) => ort.x), orte.map(({ ort }) => ort.y)];
	return {
		links: Math.min(...x) - rand,
		oben: Math.min(...y) - rand,
		rechts: Math.max(...x) + rand,
		unten: Math.max(...y) + rand
	};
}

function lot({ x, y }: Ort, { von, bis }: Kante): Ort {
	const [dx, dy] = [bis.x - von.x, bis.y - von.y];
	const laenge = dx ** 2 + dy ** 2 || 1;
	const anteil = Math.max(0, Math.min(1, ((x - von.x) * dx + (y - von.y) * dy) / laenge));
	return { x: von.x + dx * anteil, y: von.y + dy * anteil };
}

function weite(a: Ort, b: Ort): number {
	return Math.hypot(a.x - b.x, a.y - b.y);
}

function mittel(zahlen: number[]): number {
	return zahlen.reduce((summe, zahl) => summe + zahl, 0) / zahlen.length;
}

function inhalt(linie: Ort[]): number {
	const flaeche = linie.reduce((summe, a, i) => {
		const b = linie[(i + 1) % linie.length] ?? a;
		return summe + a.x * b.y - b.x * a.y;
	}, 0);
	return Math.abs(flaeche) / 2;
}
