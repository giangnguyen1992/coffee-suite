import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vite-plus/test';
import { kurveSchema as gespeicherteKurve } from '#lib/server/rezeptbuch/shot.ts';
import { erkennen, type Ereignis, type Messpunkt } from '#lib/waage/erkennung.ts';
import { kurveSchema } from '../../simulierte-waage/kurvendatei.ts';
import { kurveInGramm, kurveZuschneiden } from './kurve.ts';
import { shotVerfolgen } from './shotstand.ts';

const ordner = new URL('../waage/kurven/', import.meta.url);
const TAFEL_MS = 10_000;

function kurveLaden(name: string) {
	const inhalt = readFileSync(new URL(`${name}.json`, ordner), 'utf8');
	const { punkte, zielmenge } = kurveSchema.parse(JSON.parse(inhalt));
	return { zielmenge, punkte: punkte.map(([ms, gramm]): Messpunkt => [ms, gramm]) };
}

const fertigeIn = (ereignisse: Ereignis[]) => ereignisse.filter(({ art }) => art === 'fertig');

test('jede echte Aufnahme mit Shot ergibt eine Kurve, in der derselbe Shot steckt', () => {
	const aufnahmen = readdirSync(ordner)
		.filter((datei) => datei.startsWith('shot-2026'))
		.map((datei) => kurveLaden(datei.replace('.json', '')))
		.filter(({ punkte, zielmenge }) => fertigeIn(erkennen(punkte, zielmenge)).length > 0);
	expect(aufnahmen).toHaveLength(3);

	for (const { punkte, zielmenge } of aufnahmen) {
		const [fertig] = erkennen(punkte, zielmenge).filter(({ art }) => art === 'fertig');
		if (fertig?.art !== 'fertig') throw new Error('Hier ist kein Shot');
		const versetzte = punkte.map(([ms, gramm]): Messpunkt => [ms + 5_000_000.4, gramm]);
		const { um, ertrag, laufzeit } = fertig;
		const beginn = fertig.beginn + 5_000_000.4;
		const bisher = versetzte.filter(([ms]) => ms <= um + 5_000_000.4 + TAFEL_MS);

		const kurve = kurveZuschneiden(bisher, beginn);
		expect(gespeicherteKurve.parse(kurve)).toEqual(kurve);
		expect(kurve[0]?.[0]).toBe(0);
		const anfang = versetzte.find(([ms]) => ms >= beginn - 10_000)?.[0] ?? NaN;
		expect(beginn - anfang).toBeGreaterThan(9800);
		expect(kurve.at(-1)?.[0]).toBe(Math.round((bisher.at(-1)?.[0] ?? NaN) - anfang));
		expect(fertigeIn(erkennen(kurveInGramm(kurve), zielmenge))).toMatchObject([
			{ ertrag, laufzeit }
		]);
	}
});

test('Pausen und eine zurückgestellte Tasse gehören zum selben Shot', () => {
	const verfolgen = (name: string) => {
		const { punkte } = kurveLaden(name);
		return shotVerfolgen(erkennen(punkte, 32.4));
	};
	const fertig = { art: 'fertig', beginn: 13_603 };
	expect(verfolgen('pause-6-s-bei-25-g')).toMatchObject({
		...fertig,
		ertrag: 35.7,
		laufzeit: 18.1
	});
	expect(verfolgen('tasse-zu-frueh-weg-und-zurueck')).toMatchObject({
		...fertig,
		ertrag: 27.6,
		laufzeit: 11.9
	});
	expect(verfolgen('shot-1-tasse-4-s-weg-nach-ende')).toMatchObject({
		...fertig,
		ertrag: 35.4,
		laufzeit: 11.8
	});
	expect(verfolgen('tasse-kommt-leichter-zurueck')).toMatchObject({
		...fertig,
		ertrag: 33.9,
		laufzeit: 11.8
	});
	expect(verfolgen('tasse-zu-frueh-weg')).toMatchObject({ art: 'zuWenig', beginn: 13_603 });

	const nachtropfen = shotVerfolgen([
		{ art: 'laeuft', um: 2000, beginn: 0, nullpunkt: 0.2 },
		{ art: 'fertig', um: 16_000, grund: 'ruhe', beginn: 0, ende: 12_000, ertrag: 26, laufzeit: 12 },
		{ art: 'laeuft', um: 20_000, beginn: 18_000, nullpunkt: 26.2 },
		{ art: 'keinShot', um: 26_000, grund: 'zuWenig' }
	]);
	expect(nachtropfen).toMatchObject({ art: 'fertig', beginn: 0, ertrag: 26, laufzeit: 12 });
});
