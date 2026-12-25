import { abstand, schneidet, type Blick, type Kasten, type Punkt } from './kartenblick.ts';
import type { Ort } from './server/bohnenkatalog/index.ts';

export type Beet = { groesse: number; punkte: Punkt[] };

type Garten = {
	ort: Ort;
	landmasse: string;
	blick: Blick;
	rahmen: Kasten;
	eigeneTuete: Kasten | undefined;
	andereTueten: Kasten[];
};

const STUFEN = [
	{ groesse: 1, luft: 48, rand: 0, meidetAlle: true },
	{ groesse: 0.72, luft: 34, rand: 0, meidetAlle: true },
	{ groesse: 0.55, luft: 22, rand: 0, meidetAlle: true },
	{ groesse: 0.42, luft: 12, rand: 0, meidetAlle: true },
	{ groesse: 0.55, luft: 22, rand: 80, meidetAlle: true },
	{ groesse: 0.42, luft: 12, rand: 80, meidetAlle: true },
	{ groesse: 0.55, luft: 22, rand: 160, meidetAlle: true },
	{ groesse: 0.42, luft: 12, rand: 80, meidetAlle: false }
];
const BREITE = 30;
const HOEHE = 38;
const RASTER = 28;
const GENUG = 3;
const HOECHSTENS = 7;

export function beetAnlegen(garten: Garten): Beet {
	const { ort, landmasse, blick, rahmen, eigeneTuete, andereTueten } = garten;
	const stift = document.createElement('canvas').getContext('2d');
	const eigenes = new Path2D(ort.flaeche ?? '');
	const { stelle, kasten } = ort;
	if (!ort.flaeche) {
		eigenes.arc(stelle.x, stelle.y, (kasten.rechts - kasten.links) / 2, 0, 2 * Math.PI);
	}
	const alles = new Path2D(landmasse);
	alles.addPath(eigenes);

	let bestes: Beet = { groesse: 1, punkte: [] };
	for (const { groesse, luft, rand, meidetAlle } of STUFEN) {
		const gemiedene = [eigeneTuete ?? [], meidetAlle ? andereTueten : []].flat();
		const halbe = (BREITE * groesse) / 2;
		const boden = rand > 0 ? alles : eigenes;
		const waechst = ({ x, y }: Punkt) => {
			const strauch = { links: x - halbe, oben: y - HOEHE * groesse, rechts: x + halbe, unten: y };
			return (
				!gemiedene.some((tuete) => schneidet(strauch, tuete)) &&
				[x - halbe / 2, x, x + halbe / 2].every((wurzel) =>
					stift?.isPointInPath(boden, (wurzel - blick.x) / blick.k, (y - blick.y) / blick.k)
				)
			);
		};
		const feld = {
			links: Math.max(rahmen.links + halbe, kasten.links * blick.k + blick.x - rand),
			oben: Math.max(rahmen.oben + HOEHE, kasten.oben * blick.k + blick.y - rand),
			rechts: Math.min(rahmen.rechts - halbe, kasten.rechts * blick.k + blick.x + rand),
			unten: Math.min(rahmen.unten, kasten.unten * blick.k + blick.y + rand)
		};
		const punkte = verteilen(gitter(feld).filter(waechst), luft);
		if (punkte.length > bestes.punkte.length) bestes = { groesse, punkte };
		if (bestes.punkte.length >= GENUG) break;
	}
	const punkte = bestes.punkte
		.toSorted((a, b) => a.y - b.y)
		.map(({ x, y }) => ({ x: (x - blick.x) / blick.k, y: (y - blick.y) / blick.k }));
	return { groesse: bestes.groesse, punkte };
}

function gitter({ links, oben, rechts, unten }: Kasten): Punkt[] {
	return Array.from({ length: RASTER ** 2 }, (_, i) => ({
		x: links + ((rechts - links) * ((i % RASTER) + 0.5)) / RASTER,
		y: oben + ((unten - oben) * (Math.floor(i / RASTER) + 0.5)) / RASTER
	}));
}

function verteilen(freie: Punkt[], luft: number): Punkt[] {
	const gesetzte = freie.slice(Math.floor(freie.length / 2)).slice(0, 1);
	while (gesetzte.length > 0 && gesetzte.length < HOECHSTENS) {
		const [naechster] = freie
			.map((punkt) => ({
				punkt,
				weite: Math.min(...gesetzte.map((einer) => abstand(einer, punkt)))
			}))
			.toSorted((a, b) => b.weite - a.weite);
		if (!naechster || naechster.weite < luft) break;
		gesetzte.push(naechster.punkt);
	}
	return gesetzte;
}
