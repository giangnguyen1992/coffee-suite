import {
	geoArea,
	geoAzimuthalEqualArea,
	geoCentroid,
	geoContains,
	geoDistance,
	geoNaturalEarth1,
	geoPath,
	type GeoContext,
	type GeoProjection
} from 'd3-geo';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { merge } from 'topojson-client';
import { z } from 'zod';
import { GROSSREGIONEN, LAENDER } from '../src/lib/laender.ts';

type Punkt = [x: number, y: number];
type Ring = Punkt[];

const ZIEL = new URL('../src/lib/server/beanCatalog/outlines.json', import.meta.url);
const KARTENZIEL = new URL('../src/lib/server/beanCatalog/worldMap.json', import.meta.url);
const LANDESKUNDE = new URL('../src/lib/server/beanCatalog/countryGuide/', import.meta.url);
const BLATT = 120;
const RAND = 8;
const PUNKTABSTAND = 2;
const KLEINSTER_ANTEIL = 0.015;
const WEITESTER_SPRUNG = 6 * (Math.PI / 180);
const KARTENBREITE = 1000;
const KARTENMITTE = 11;
const KARTENPUNKTABSTAND = 1.2;
const INSELPUNKTABSTAND = 0.3;
const INSELSAUM = 1;
const KLEINE_INSEL = 0.0003;
const KLEINSTE_INSEL = 0.00008;
const INSELRADIUS = 3;
const INNEN = 0.6;
const RASTER = 60;
const HAWAII: Punkt = [-157.5, 20.7];

const STELLEN_VON_HAND: Partial<Record<string, Punkt>> = {
	AQ: [11, -66],
	BQ: [-68.3, 12.2],
	BV: [3.4, -54.4],
	CC: [96.8, -12.2],
	CX: [105.6, -10.5],
	GF: [-53.1, 4],
	GI: [-5.4, 36.1],
	GP: [-61.6, 16.2],
	MQ: [-61, 14.7],
	RE: [55.5, -21.1],
	SJ: [16, 78.5],
	TK: [-171.8, -9.2],
	TV: [179.2, -8.5],
	UM: [-160, 5.9],
	YT: [45.2, -12.8]
};

const punkt = z.tuple([z.number(), z.number()]);
const bogen = z.number().array();
const weltatlas = z.object({
	type: z.literal('Topology'),
	transform: z.object({ scale: punkt, translate: punkt }),
	arcs: punkt.array().array(),
	objects: z.object({
		countries: z.object({
			type: z.literal('GeometryCollection'),
			geometries: z.array(
				z.discriminatedUnion('type', [
					z.object({ type: z.literal('Polygon'), id: z.string().optional(), arcs: bogen.array() }),
					z.object({
						type: z.literal('MultiPolygon'),
						id: z.string().optional(),
						arcs: bogen.array().array()
					})
				])
			)
		})
	})
});

const landeskunde = z.record(
	z.string(),
	z.object({
		growingRegions: z.object({
			entries: z.array(z.object({ name: z.string(), point: punkt.optional() }))
		})
	})
);

type Welt = z.infer<typeof weltatlas>;
type Gebiete = Parameters<typeof merge>[1];

const [feineWelt, flaechen] = weltLesen('50m');

const umrisse = LAENDER.flatMap(({ land, name, erdteil }) => {
	const eigene = flaechen.get(land);
	if (eigene) return [[land, zeichnen(ohneFerneGebiete(aussenringe(eigene)))]];
	if (erdteil) throw new Error(`Natural Earth führt ${name} nicht`);
	return [];
});

const hawaii = aussenringe(flaechen.get('US') ?? []).filter(
	(ring) =>
		geoDistance(geoCentroid({ type: 'Polygon', coordinates: [ring] }), HAWAII) < WEITESTER_SPRUNG
);
const grossregionen = GROSSREGIONEN.map(({ grossregion }) => {
	const eigene = LAENDER.filter((land) => land.grossregion === grossregion);
	const ringe = aussenringe(eigene.flatMap(({ land }) => flaechen.get(land) ?? []));
	return [grossregion, zeichnen(ringe.filter((ring) => flaeche(ring) > KLEINSTE_INSEL))];
});

const alle = Object.fromEntries([...umrisse, ['US-HI', zeichnen(hawaii)], ...grossregionen]);
writeFileSync(ZIEL, `${JSON.stringify(alle, null, '\t')}\n`);
console.log(`${umrisse.length} von ${LAENDER.length} Ländern haben einen Umriss`);

const [grobeWelt, grobeFlaechen] = weltLesen('110m');
const weltprojektion = geoNaturalEarth1()
	.rotate([-KARTENMITTE, 0])
	.precision(0)
	.fitWidth(KARTENBREITE, { type: 'Sphere' });

const anbauregionen = anbauregionenLesen();
const angebauteInseln = new Map(
	Array.from(anbauregionen, ([land, punkte]) => [land, inselnFinden(land, punkte)])
);

const landmasse = aussenringe(
	[...grobeFlaechen].flatMap(([land, gebiete]) => (land === 'AQ' ? [] : gebiete)),
	grobeWelt
).filter((ring) => flaeche(ring) > KLEINSTE_INSEL);

const laender = LAENDER.map(({ land, name, erdteil }) => {
	const vonHand = STELLEN_VON_HAND[land];
	const eigene = vonHand ? undefined : grobeFlaechen.get(land);
	if (erdteil && !eigene) throw new Error(`Die Weltkarte führt ${name} nicht`);
	if (eigene) {
		const ringe = ohneFerneGebiete(aussenringe(eigene, grobeWelt));
		const inseln = angebauteInseln.get(land) ?? [];
		const kasten = kastenUm(ringeZeichnen([...ringe, ...inseln], weltprojektion, 0).flat());
		const gezeichnet = aufDerKarte(ringe) + inselnAufDerKarte(inseln);
		const kleine = inseln.filter((insel) => flaeche(insel) < KLEINE_INSEL);
		return [
			land,
			{
				shape: gezeichnet,
				...(kleine.length > 0 && { smallIslands: inselnAufDerKarte(kleine) }),
				position: mitteFinden(ringe),
				box: kasten
			}
		];
	}
	const kleine = flaechen.get(land);
	if (!vonHand && !kleine) throw new Error(`${name} hat keine Stelle auf der Weltkarte`);
	const stelle = vonHand
		? alsStelle(weltprojektion(vonHand))
		: mitteFinden(aussenringe(kleine ?? []).toSorted((a, b) => flaeche(b) - flaeche(a)));
	const insel = [-INSELRADIUS, INSELRADIUS].map((r): Punkt => [stelle.x + r, stelle.y + r]);
	return [land, { shape: null, position: stelle, box: kastenUm(insel) }];
});

const weltkarte = {
	landmass: aufDerKarte(landmasse) + inselnAufDerKarte([...angebauteInseln.values()].flat()),
	countries: Object.fromEntries(laender),
	growingRegions: Object.fromEntries(
		Array.from(anbauregionen, ([land, punkte]) => [
			land,
			Object.fromEntries(
				Array.from(punkte, ([name, punkt]) => [name, alsStelle(weltprojektion(punkt))])
			)
		])
	)
};
writeFileSync(KARTENZIEL, `${JSON.stringify(weltkarte, null, '\t')}\n`);

function weltLesen(massstab: '50m' | '110m') {
	const quelle = new URL(import.meta.resolve(`world-atlas/countries-${massstab}.json`));
	const welt = weltatlas.parse(JSON.parse(readFileSync(quelle, 'utf8')));
	const flaechen = Map.groupBy(welt.objects.countries.geometries, ({ id }) =>
		id === undefined ? undefined : new Intl.Locale(`und-${id}`).region
	);
	return [welt, flaechen] as const;
}

function anbauregionenLesen() {
	const angaben = readdirSync(LANDESKUNDE)
		.filter((datei) => datei.endsWith('.json'))
		.map((datei) =>
			landeskunde.parse(JSON.parse(readFileSync(new URL(datei, LANDESKUNDE), 'utf8')))
		);
	const jeKennung = new Map(angaben.flatMap((eine) => Object.entries(eine)));
	return new Map(
		LAENDER.flatMap(({ land }) => {
			const eintraege = jeKennung.get(land)?.growingRegions.entries ?? [];
			const punkte = eintraege.flatMap(({ name, point: punkt }) =>
				punkt ? [[name, punkt] as const] : []
			);
			return punkte.length > 0 ? [[land, new Map(punkte)] as const] : [];
		})
	);
}

function inselnFinden(land: string, punkte: Map<string, Punkt>): Ring[] {
	const grobe = aussenringe(grobeFlaechen.get(land) ?? [], grobeWelt);
	const gezeichnete = ohneFerneGebiete(grobe);
	const feine = aussenringe(flaechen.get(land) ?? []);
	const inseln = new Set<Ring>();
	for (const [name, punkt] of punkte) {
		const feiner = feine.find((ring) => liegtAuf(ring, punkt));
		if (!feiner) throw new Error(`${name} liegt nicht in ${land}`);
		if (gezeichnete.some((ring) => istDieselbeInsel(ring, feiner))) continue;
		inseln.add(grobe.find((ring) => istDieselbeInsel(ring, feiner)) ?? feiner);
	}
	return [...inseln];
}

function istDieselbeInsel(grober: Ring, feiner: Ring): boolean {
	return (
		grober.some((ecke) => liegtAuf(feiner, ecke)) || feiner.some((ecke) => liegtAuf(grober, ecke))
	);
}

function liegtAuf(ring: Ring, stelle: Punkt): boolean {
	return geoContains({ type: 'Polygon', coordinates: [ring] }, stelle);
}

function aufDerKarte(ringe: Ring[]): string {
	return ringeZeichnen(ringe, weltprojektion, KARTENPUNKTABSTAND).map(sparsamAbrunden).join('');
}

function inselnAufDerKarte(inseln: Ring[]): string {
	return inseln
		.flatMap((insel) => {
			const ringe = ringeZeichnen([insel], weltprojektion, INSELPUNKTABSTAND);
			return flaeche(insel) > KLEINSTE_INSEL ? ringe : ringe.map(verbreitern);
		})
		.map(sparsamAbrunden)
		.join('');
}

function verbreitern(ring: Ring): Ring {
	const summe = ring.reduce(([a, b], [x, y]): Punkt => [a + x, b + y], [0, 0]);
	const mitte: Punkt = [summe[0] / ring.length, summe[1] / ring.length];
	return ring.map(([x, y]) => {
		const mal = 1 + INSELSAUM / weite([x, y], mitte);
		return [mitte[0] + (x - mitte[0]) * mal, mitte[1] + (y - mitte[1]) * mal];
	});
}

function mitteFinden([groesster]: Ring[]) {
	if (!groesster) throw new Error('Ein Land ohne Fläche hat keine Mitte');
	const [ring] = ringeZeichnen([groesster], weltprojektion, 0);
	const schwerpunkt = weltprojektion(geoCentroid({ type: 'Polygon', coordinates: [groesster] }));
	if (!ring || !schwerpunkt) return alsStelle(schwerpunkt);
	const { left: links, top: oben, right: rechts, bottom: unten } = kastenUm(ring);
	const gitter = Array.from({ length: RASTER ** 2 }, (_, i): Punkt => {
		const [spalte, zeile] = [(i % RASTER) / RASTER, Math.floor(i / RASTER) / RASTER];
		return [links + (rechts - links) * spalte, oben + (unten - oben) * zeile];
	});
	const innere = [schwerpunkt, ...gitter]
		.map((punkt) => ({ punkt, tiefe: tiefeIn(ring, punkt) }))
		.filter(({ tiefe }) => tiefe > 0);
	const tiefste = Math.max(...innere.map(({ tiefe }) => tiefe));
	const [mitte] = innere
		.filter(({ tiefe }) => tiefe >= tiefste * INNEN)
		.toSorted((a, b) => weite(a.punkt, schwerpunkt) - weite(b.punkt, schwerpunkt));
	return alsStelle(mitte?.punkt ?? schwerpunkt);
}

function kastenUm(punkte: Punkt[]) {
	const xs = punkte.map(([x]) => x);
	const ys = punkte.map(([, y]) => y);
	return {
		left: Math.floor(Math.min(...xs)),
		top: Math.floor(Math.min(...ys)),
		right: Math.ceil(Math.max(...xs)),
		bottom: Math.ceil(Math.max(...ys))
	};
}

function tiefeIn(ring: Ring, [x, y]: Punkt): number {
	let innen = false;
	let naechste = Infinity;
	ring.forEach(([ax, ay], i) => {
		const [bx, by] = ring[(i + 1) % ring.length] ?? [ax, ay];
		if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) innen = !innen;
		const laenge = (bx - ax) ** 2 + (by - ay) ** 2;
		const anteil = laenge && ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / laenge;
		const t = Math.min(1, Math.max(0, anteil));
		naechste = Math.min(naechste, weite([x, y], [ax + t * (bx - ax), ay + t * (by - ay)]));
	});
	return innen ? naechste : -naechste;
}

function weite(a: Punkt, b: Punkt): number {
	return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function alsStelle(punkt: Punkt | null) {
	if (!punkt) throw new Error('Die Stelle liegt nicht auf der Karte');
	return { x: Number(punkt[0].toFixed(1)), y: Number(punkt[1].toFixed(1)) };
}

function aussenringe(eigene: Gebiete, welt: Welt = feineWelt): Ring[] {
	return merge(welt, eigene).coordinates.map(([aussen]) => punkt.array().parse(aussen));
}

function ohneFerneGebiete(ringe: Ring[]): Ring[] {
	const [groesster, ...kleinere] = ringe.toSorted((a, b) => flaeche(b) - flaeche(a));
	if (!groesster) return [];
	const weitesterSprung = Math.min(WEITESTER_SPRUNG, 3 * Math.sqrt(flaeche(groesster)));
	const zusammen = [groesster];
	const uebrige = new Set(
		kleinere.filter((ring) => flaeche(ring) > flaeche(groesster) * KLEINSTER_ANTEIL)
	);
	for (const erreicht of zusammen) {
		for (const ring of uebrige) {
			if (abstand(erreicht, ring) > weitesterSprung) continue;
			uebrige.delete(ring);
			zusammen.push(ring);
		}
	}
	return zusammen;
}

function flaeche(ring: Ring): number {
	return geoArea({ type: 'Polygon', coordinates: [ring] });
}

function abstand(einer: Ring, anderer: Ring): number {
	return Math.min(...einer.map((a) => Math.min(...anderer.map((b) => geoDistance(a, b)))));
}

function zeichnen(ringe: Ring[]): string {
	const geometrie = { type: 'MultiPolygon' as const, coordinates: ringe.map((ring) => [ring]) };
	const [laenge, breite] = geoCentroid(geometrie);
	const projektion = geoAzimuthalEqualArea()
		.rotate([-laenge, -breite])
		.precision(0)
		.fitExtent(
			[
				[RAND, RAND],
				[BLATT - RAND, BLATT - RAND]
			],
			geometrie
		);
	return ringeZeichnen(ringe, projektion, PUNKTABSTAND).map(abrunden).join('');
}

function ringeZeichnen(ringe: Ring[], projektion: GeoProjection, abstand: number): Ring[] {
	const gezeichnete: Ring[] = [];
	const stift: GeoContext = {
		beginPath() {},
		moveTo: (x, y) => gezeichnete.push([[x, y]]),
		lineTo(x, y) {
			const ring = gezeichnete.at(-1);
			const letzter = ring?.at(-1);
			if (letzter && Math.hypot(x - letzter[0], y - letzter[1]) > abstand) ring?.push([x, y]);
		},
		closePath() {},
		arc() {}
	};
	geoPath(
		projektion,
		stift
	)({
		type: 'MultiPolygon',
		coordinates: ringe.map((ring) => [ring])
	});
	return gezeichnete;
}

function abrunden(ring: Ring): string {
	const mitten = ring.map((ecke, i) => {
		const [x, y] = ring[(i + 1) % ring.length] ?? ecke;
		return stelle([(ecke[0] + x) / 2, (ecke[1] + y) / 2]);
	});
	if (ring.length < 3) return '';
	return `M${mitten.at(-1)}${ring.map((ecke, i) => `Q${stelle(ecke)} ${mitten[i]}`).join('')}Z`;
}

function sparsamAbrunden(ring: Ring): string {
	if (ring.length < 3) return '';
	const zehntel = ring.map(([x, y]): Punkt => [Math.round(x * 10), Math.round(y * 10)]);
	const [letzte = [0, 0]] = zehntel.slice(-1);
	const mitten = zehntel.map((ecke, i) =>
		mitteZwischen(ecke, zehntel[i + 1] ?? zehntel[0] ?? ecke)
	);
	const anfang = mitteZwischen(letzte, zehntel[0] ?? letzte);
	const kurven = zehntel.map((ecke, i) => {
		const von = mitten[i - 1] ?? anfang;
		return `q${schritt(von, ecke)} ${schritt(von, mitten[i] ?? ecke)}`;
	});
	return `M${schritt([0, 0], anfang)}${kurven.join('')}Z`.replaceAll(' -', '-');
}

function mitteZwischen(a: Punkt, b: Punkt): Punkt {
	return [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2)];
}

function schritt(von: Punkt, nach: Punkt): string {
	return [nach[0] - von[0], nach[1] - von[1]]
		.map((zehntel) => String(zehntel / 10).replace(/^(-?)0\./, '$1.'))
		.join(' ');
}

function stelle([x, y]: Punkt): string {
	return `${Number(x.toFixed(1))} ${Number(y.toFixed(1))}`;
}
