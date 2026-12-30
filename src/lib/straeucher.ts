import {
	abstand,
	GROESSTER_ZOOM,
	liegtIn,
	schneidet,
	type Blick,
	type Kasten,
	type Punkt
} from './kartenblick.ts';
import type { MapSpot } from './server/beanCatalog/index.ts';

type Schild = { name: string; versatz: Punkt };
type Strauch = Punkt & { traegtKirschen: boolean; schild?: Schild };
export type Beet = { groesse: number; straeucher: Strauch[] };

export const SCHILD = { gewicht: 700, schrift: 0.875, hoehe: 1.125, polster: 0.3125 };

type Garten = {
	ort: MapSpot;
	landmasse: string;
	blick: Blick;
	rahmen: Kasten;
	eigeneTuete: Kasten | undefined;
	andereTueten: Kasten[];
	tuetenteile: Kasten[];
};

type Anbauregion = MapSpot['growingRegions'][number];
type Gesetzt = { fuss: Punkt; anbauregion?: Anbauregion };
type Bepflanzung = { groesse: number; gesetzte: Gesetzt[] };
type Boden = { istEigener: (punkt: Punkt) => boolean; istLand: (punkt: Punkt) => boolean };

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
const GENUG_ANBAUREGIONEN = 5;
const WEITESTER_UMZUG = 40;
const SCHRITT = 4;
const SPALT = 2;
const ENTLANG = [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6, 0.8, -0.8];
const ABSTAENDE_ZU_FREMDEN = [8, 5];
const SCHILDER_AB = 200;

export function beetAnlegen(garten: Garten): Beet {
	const { ort, blick } = garten;
	const boden = bodenPruefen(garten);
	const { groesse, gesetzte } =
		ort.growingRegions.length > 0
			? inAnbauregionenSetzen(garten, boden)
			: ueberallVerteilen(garten, boden);
	const schilder = schilderStellen(garten, { groesse, gesetzte });
	const straeucher = gesetzte
		.map(({ fuss, anbauregion }, i) => ({
			x: (fuss.x - blick.x) / blick.k,
			y: (fuss.y - blick.y) / blick.k,
			traegtKirschen: anbauregion?.hasCherries ?? ort.beans.length > 0,
			schild: schilder[i]
		}))
		.toSorted((a, b) => a.y - b.y);
	return { groesse, straeucher };
}

function bodenPruefen({ ort, landmasse, blick }: Garten): Boden {
	const stift = document.createElement('canvas').getContext('2d');
	const eigenes = new Path2D(ort.shape ?? '');
	const { position: stelle, box: kasten } = ort;
	if (!ort.shape) {
		eigenes.arc(stelle.x, stelle.y, (kasten.right - kasten.left) / 2, 0, 2 * Math.PI);
	}
	const alles = new Path2D(landmasse);
	alles.addPath(eigenes);
	const liegtAuf = (flaeche: Path2D, { x, y }: Punkt) =>
		stift?.isPointInPath(flaeche, (x - blick.x) / blick.k, (y - blick.y) / blick.k) ?? false;
	const geprueft = new Map<string, boolean>();
	const istLand = (punkt: Punkt) => {
		const stelle = `${punkt.x} ${punkt.y}`;
		const ergebnis = geprueft.get(stelle) ?? liegtAuf(alles, punkt);
		geprueft.set(stelle, ergebnis);
		return ergebnis;
	};
	return { istEigener: (punkt) => liegtAuf(eigenes, punkt), istLand };
}

function inAnbauregionenSetzen(garten: Garten, { istEigener, istLand }: Boden): Bepflanzung {
	const { ort, blick, rahmen, tuetenteile } = garten;
	const hindernisse = tuetenteile.map((teil) => erweitert(teil, SPALT));
	const land = aufDemSchirm(ort.box, blick);
	const wurzeln = ort.growingRegions.map((anbauregion) => {
		const { x, y } = anbauregion.position;
		const punkt = { x: x * blick.k + blick.x, y: y * blick.k + blick.y };
		return { anbauregion, punkt, fuss: naechster(punkt, istEigener, spannweite(land)) ?? punkt };
	});
	const verlangt = Math.min(GENUG_ANBAUREGIONEN, wurzeln.length);
	const verlangteGenannte = Math.min(HOECHSTENS, genannteZaehlen(wurzeln));
	const setzen = ({ groesse, luft }: (typeof STUFEN)[number], umzugDesErsten: number) => {
		const gesetzte: Gesetzt[] = [];
		const istOffen = (fuss: Punkt) => {
			const kasten = strauchkasten(fuss, groesse);
			return liegtIn(kasten, rahmen) && !hindernisse.some((teil) => schneidet(kasten, teil));
		};
		const hatLuft = (fuss: Punkt) =>
			gesetzte.every(
				(anderer) =>
					abstand(anderer.fuss, fuss) >= luft &&
					!schneidet(
						erweitert(strauchkasten(anderer.fuss, groesse), SPALT),
						strauchkasten(fuss, groesse)
					)
			);
		const ausweichen = (punkt: Punkt, umzug: number) => {
			const fremde: Punkt[] = [];
			for (const ziel of umkreis(punkt, umzug)) {
				if (!istOffen(ziel) || !hatLuft(ziel)) continue;
				if (istEigener(ziel)) return ziel;
				fremde.push(ziel);
			}
			return fremde.find(istLand);
		};
		for (const { anbauregion, punkt, fuss } of wurzeln) {
			if (gesetzte.length === HOECHSTENS) break;
			const umzug = gesetzte.length === 0 ? umzugDesErsten : WEITESTER_UMZUG;
			const platz = istOffen(fuss) ? [fuss].find(hatLuft) : ausweichen(punkt, umzug);
			if (platz) gesetzte.push({ fuss: platz, anbauregion });
		}
		return { groesse, gesetzte };
	};

	let beste: Bepflanzung = { groesse: 1, gesetzte: [] };
	for (const umzugDesErsten of [WEITESTER_UMZUG, spannweite(rahmen)]) {
		for (const stufe of STUFEN.filter(({ rand }) => rand === 0)) {
			const { groesse, gesetzte } = setzen(stufe, umzugDesErsten);
			const mehrGenannte = genannteZaehlen(gesetzte) - genannteZaehlen(beste.gesetzte);
			const mehr = mehrGenannte || gesetzte.length - beste.gesetzte.length;
			if (mehr > 0) beste = { groesse, gesetzte };
			if (genannteZaehlen(gesetzte) >= verlangteGenannte && gesetzte.length >= verlangt) break;
		}
		const istVersorgt = verlangteGenannte === 0 || genannteZaehlen(beste.gesetzte) > 0;
		if (istVersorgt && beste.gesetzte.length > 0) break;
	}
	return beste;
}

function genannteZaehlen(gesetzte: { anbauregion?: Anbauregion }[]): number {
	return gesetzte.filter(({ anbauregion }) => anbauregion?.isNamed).length;
}

function naechster(
	mitte: Punkt,
	passt: (punkt: Punkt) => boolean,
	hoechstens: number
): Punkt | undefined {
	for (const punkt of umkreis(mitte, hoechstens)) if (passt(punkt)) return punkt;
	return undefined;
}

function* umkreis(mitte: Punkt, hoechstens: number): Generator<Punkt> {
	yield mitte;
	for (let radius = SCHRITT; radius <= hoechstens; radius += SCHRITT) {
		const anzahl = Math.ceil((2 * Math.PI * radius) / SCHRITT);
		for (let i = 0; i < anzahl; i++) {
			const winkel = (2 * Math.PI * i) / anzahl;
			yield { x: mitte.x + radius * Math.cos(winkel), y: mitte.y + radius * Math.sin(winkel) };
		}
	}
}

function schilderStellen(
	{ ort, rahmen, tuetenteile }: Garten,
	{ groesse, gesetzte }: Bepflanzung
): (Schild | undefined)[] {
	const { left: links, top: oben, right: rechts, bottom: unten } = ort.box;
	const messer = document.createElement('canvas').getContext('2d');
	if (!messer || Math.max(rechts - links, unten - oben) * GROESSTER_ZOOM < SCHILDER_AB) return [];

	const { fontFamily } = getComputedStyle(document.body);
	const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
	messer.font = `${SCHILD.gewicht} ${SCHILD.schrift * rem}px ${fontFamily}`;
	const belegt = tuetenteile.map((teil) => erweitert(teil, SPALT));
	return gesetzte.map(({ fuss, anbauregion }) => {
		if (!anbauregion) return undefined;
		const { name } = anbauregion;
		const breite = messer.measureText(name).width + 2 * SCHILD.polster * rem;
		const fremde = gesetzte
			.filter((anderer) => anderer.fuss !== fuss)
			.map((anderer) => strauchkasten(anderer.fuss, groesse));
		const freie = schildplaetze(strauchkasten(fuss, groesse), breite, SCHILD.hoehe * rem).filter(
			(kasten) => liegtIn(kasten, rahmen) && !belegt.some((anderer) => schneidet(kasten, anderer))
		);
		const [platz] = ABSTAENDE_ZU_FREMDEN.flatMap((abstand) =>
			freie.filter(
				(kasten) => !fremde.some((strauch) => schneidet(kasten, erweitert(strauch, abstand)))
			)
		);
		if (!platz) return undefined;
		belegt.push(erweitert(platz, SPALT));
		return { name, versatz: { x: platz.left - fuss.x, y: platz.top - fuss.y } };
	});
}

function schildplaetze(strauch: Kasten, breite: number, hoehe: number): Kasten[] {
	const { left: links, top: oben, right: rechts, bottom: unten } = strauch;
	return ENTLANG.flatMap((anteil) => {
		const x = (links + rechts - breite + anteil * (rechts - links + breite)) / 2;
		const y = (oben + unten - hoehe + anteil * (unten - oben + hoehe)) / 2;
		return [
			{ x, y: unten + SPALT },
			{ x: rechts + SPALT, y },
			{ x: links - SPALT - breite, y },
			{ x, y: oben - SPALT - hoehe }
		];
	}).map(({ x, y }) => ({ left: x, top: y, right: x + breite, bottom: y + hoehe }));
}

function strauchkasten({ x, y }: Punkt, groesse: number): Kasten {
	const halbe = (BREITE * groesse) / 2;
	return { left: x - halbe, top: y - HOEHE * groesse, right: x + halbe, bottom: y };
}

function erweitert(
	{ left: links, top: oben, right: rechts, bottom: unten }: Kasten,
	um: number
): Kasten {
	return { left: links - um, top: oben - um, right: rechts + um, bottom: unten + um };
}

function aufDemSchirm(
	{ left: links, top: oben, right: rechts, bottom: unten }: Kasten,
	{ k, x, y }: Blick
): Kasten {
	return { left: links * k + x, top: oben * k + y, right: rechts * k + x, bottom: unten * k + y };
}

function spannweite({ left: links, top: oben, right: rechts, bottom: unten }: Kasten): number {
	return Math.hypot(rechts - links, unten - oben);
}

function ueberallVerteilen(garten: Garten, { istEigener, istLand }: Boden): Bepflanzung {
	const { ort, blick, rahmen, eigeneTuete, andereTueten } = garten;
	const land = aufDemSchirm(ort.box, blick);

	let beste: { groesse: number; punkte: Punkt[] } = { groesse: 1, punkte: [] };
	for (const { groesse, luft, rand, meidetAlle } of STUFEN) {
		const gemiedene = [eigeneTuete ?? [], meidetAlle ? andereTueten : []].flat();
		const halbe = (BREITE * groesse) / 2;
		const traegt = rand > 0 ? istLand : istEigener;
		const waechst = ({ x, y }: Punkt) =>
			!gemiedene.some((tuete) => schneidet(strauchkasten({ x, y }, groesse), tuete)) &&
			[x - halbe / 2, x, x + halbe / 2].every((wurzel) => traegt({ x: wurzel, y }));
		const feld = {
			left: Math.max(rahmen.left + halbe, land.left - rand),
			top: Math.max(rahmen.top + HOEHE, land.top - rand),
			right: Math.min(rahmen.right - halbe, land.right + rand),
			bottom: Math.min(rahmen.bottom, land.bottom + rand)
		};
		const punkte = verteilen(gitter(feld).filter(waechst), luft);
		if (punkte.length > beste.punkte.length) beste = { groesse, punkte };
		if (beste.punkte.length >= GENUG) break;
	}
	return { groesse: beste.groesse, gesetzte: beste.punkte.map((fuss) => ({ fuss })) };
}

function gitter({ left: links, top: oben, right: rechts, bottom: unten }: Kasten): Punkt[] {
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
