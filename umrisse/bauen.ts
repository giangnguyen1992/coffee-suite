import {
	geoArea,
	geoAzimuthalEqualArea,
	geoCentroid,
	geoDistance,
	geoPath,
	type GeoContext
} from 'd3-geo';
import { readFileSync, writeFileSync } from 'node:fs';
import { merge } from 'topojson-client';
import { z } from 'zod';
import { LAENDER } from '../src/lib/laender.ts';

type Punkt = [x: number, y: number];
type Ring = Punkt[];

const ZIEL = new URL('../src/lib/server/bohnenkatalog/umrisse.json', import.meta.url);
const BLATT = 120;
const RAND = 8;
const PUNKTABSTAND = 2;
const KLEINSTER_ANTEIL = 0.015;
const WEITESTER_SPRUNG = 6 * (Math.PI / 180);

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

const quelle = new URL(import.meta.resolve('world-atlas/countries-50m.json'));
const welt = weltatlas.parse(JSON.parse(readFileSync(quelle, 'utf8')));
const flaechen = Map.groupBy(welt.objects.countries.geometries, ({ id }) =>
	id === undefined ? undefined : new Intl.Locale(`und-${id}`).region
);

const umrisse = LAENDER.flatMap(({ land, name, erdteil }) => {
	const eigene = flaechen.get(land);
	if (eigene) return [[land, zeichnen(ohneFerneGebiete(aussenringe(eigene)))]];
	if (erdteil) throw new Error(`Natural Earth führt ${name} nicht`);
	return [];
});

writeFileSync(ZIEL, `${JSON.stringify(Object.fromEntries(umrisse), null, '\t')}\n`);
console.log(`${umrisse.length} von ${LAENDER.length} Ländern haben einen Umriss`);

function aussenringe(eigene: Parameters<typeof merge>[1]): Ring[] {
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
	const gezeichnete: Ring[] = [];
	const stift: GeoContext = {
		beginPath() {},
		moveTo: (x, y) => gezeichnete.push([[x, y]]),
		lineTo(x, y) {
			const ring = gezeichnete.at(-1);
			const letzter = ring?.at(-1);
			if (letzter && Math.hypot(x - letzter[0], y - letzter[1]) > PUNKTABSTAND) ring?.push([x, y]);
		},
		closePath() {},
		arc() {}
	};
	geoPath(projektion, stift)(geometrie);
	return gezeichnete.map(abrunden).join('');
}

function abrunden(ring: Ring): string {
	const mitten = ring.map((ecke, i) => {
		const [x, y] = ring[(i + 1) % ring.length] ?? ecke;
		return stelle([(ecke[0] + x) / 2, (ecke[1] + y) / 2]);
	});
	if (ring.length < 3) return '';
	return `M${mitten.at(-1)}${ring.map((ecke, i) => `Q${stelle(ecke)} ${mitten[i]}`).join('')}Z`;
}

function stelle([x, y]: Punkt): string {
	return `${Number(x.toFixed(1))} ${Number(y.toFixed(1))}`;
}
