import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { tagesname } from '#lib/datum.ts';
import { TAG } from '#lib/dauer.ts';
import { istGrossregion, LAENDER } from '#lib/laender.ts';
import { bean, search } from '#lib/server/beanCatalog/index.ts';
import { database, startDatabase } from '#lib/server/database/index.ts';
import {
	myTaste,
	openReviews,
	rebuyVerdicts,
	reviewsFor,
	tasteMap,
	validShots
} from '#lib/server/taste/index.ts';
import { mitNachfragen } from '#lib/server/nachfrage.ts';
import {
	duell,
	figurWaehlen,
	herausgenommene,
	mahlgradEintragen,
	naechsteVersion,
	rezept,
	shot,
	shotEintragen,
	ueberblick,
	verlauf
} from '#lib/server/rezeptbuch/index.ts';
import { stand } from '#lib/server/theke/index.ts';
import type { Beispielstand } from './beispielstaende';
import { beispielstandLaden } from './laden';
import { neuePackungAnlegen } from './neuePackung';

beforeEach(() => startDatabase(':memory:'));
afterEach(() => {
	database().close();
	vi.useRealTimers();
});

const BOHNE_UND_TROPFEN = { G: 'bohne', H: 'tropfen' };
const INHALT: Record<
	Exclude<
		Beispielstand,
		| 'alltag'
		| 'neue-packung'
		| 'claude-war-da'
		| 'volles-regal'
		| 'zeugnisse'
		| 'erster-geschmack'
		| 'hundert-bohnen'
		| 'bohne-gealtert'
		| 'duelle'
		| 'mutig-heute'
		| 'auffaellig'
		| 'langer-verlauf'
		| 'alte-getraenke'
	>,
	object
> = {
	leer: { G: null, H: null }
};

test('jeder Beispielstand ersetzt alles, und scheitert er, bleibt der vorige unverändert', async () => {
	for (const [stand, figuren] of Object.entries(INHALT)) {
		await vollStellen();
		await beispielstandLaden(stand as Beispielstand);
		expect(inhalt(), stand).toEqual({ figuren, zeilen: { person: 2 } });
	}

	await vollStellen();
	const vorher = inhalt();
	expect(vorher).toEqual({
		figuren: { G: 'tropfen', H: 'bohne' },
		zeilen: {
			person: 2,
			bohne: 2,
			bohne_land: 3,
			packung: 3,
			rezept: 2,
			rezeptversion: 2,
			beste_wechsel: 2,
			bestellung: 2,
			shot: 3,
			kurve: 1,
			uebliche_laufzeit: 1,
			mahlgrad_aenderung: 3,
			mahlgrad_vorschlag: 1
		}
	});
	database().exec(`
		CREATE TEMP TRIGGER helena_scheitert BEFORE UPDATE OF figur ON person
		WHEN NEW.kuerzel = 'H' AND NEW.figur IS NOT NULL
		BEGIN SELECT RAISE(ABORT, 'Kein Milchtropfen da'); END`);
	await expect(beispielstandLaden('alltag')).rejects.toThrow('Kein Milchtropfen da');
	expect(inhalt()).toEqual(vorher);
});

test('„Volles Regal“ zeigt 21 Bohnen, und jeder andere Stand räumt sie wieder ab', async () => {
	for (const [stand, figuren] of Object.entries(INHALT)) {
		await beispielstandLaden('volles-regal');
		expect(inhalt().zeilen).toMatchObject({ bohne: 21, bohne_bild: 3 });
		await beispielstandLaden(stand as Beispielstand);
		expect(inhalt(), stand).toEqual({ figuren, zeilen: { person: 2 } });
	}

	await beispielstandLaden('volles-regal');
	const alle = search().map((gefundene) => ({ ...gefundene, ...bean(gefundene.id) }));
	const im = (zustand: string) => alle.filter((eine) => eine.state === zustand);
	const mitBild = alle.filter(({ imageChangedAt: bildVom }) => bildVom).map(({ name }) => name);
	expect(mitBild.sort()).toEqual(['Kiruna', 'Leuchtturm', 'Nordlicht']);
	const verschiedene = (werte: string[]) => new Set(werte).size;
	expect(['open', 'unopened', 'finished'].map((zustand) => im(zustand).length)).toEqual([2, 9, 10]);
	expect(im('open').map(({ unopenedBags: imSchrank }) => imSchrank)).toContain(1);
	expect([...im('open'), ...im('finished')].every(({ hasShots: hatShots }) => hatShots)).toBe(true);
	expect(ueberblick()).toMatchObject([
		{ figur: 'bohne', bestellungen: [] },
		{ figur: 'tropfen', bestellungen: [] }
	]);

	expect(verschiedene(alle.map(({ roastLevel: roestgrad }) => roestgrad))).toBe(3);
	expect(verschiedene(alle.map(({ pastelColor: pastellfarbe }) => pastellfarbe))).toBe(8);
	const laender = alle
		.flatMap(({ origin: herkunft }) => herkunft)
		.filter((herkunft) => !istGrossregion(herkunft));
	const kaffeelaender = LAENDER.filter(({ erdteil }) => erdteil).map(({ land }) => land);
	expect(verschiedene(laender)).toBeGreaterThanOrEqual(12);
	expect(laender.some((land) => !kaffeelaender.includes(land))).toBe(true);
	expect(alle.filter(({ origin: herkunft }) => herkunft.length > 1).length).toBeGreaterThanOrEqual(
		2
	);
	const nurAusGrossregionen = alle.filter(
		({ origin: herkunft }) => herkunft.length > 0 && herkunft.every(istGrossregion)
	);
	expect(nurAusGrossregionen).toHaveLength(1);
	const ohneAngaben = alle.filter((eine) => !eine.roaster && eine.origin.length === 0);
	expect(ohneAngaben).toHaveLength(1);
	const istAngegeben = (wert: unknown) =>
		wert !== null && (!Array.isArray(wert) || wert.length > 0);
	expect(alle.filter((eine) => Object.values(eine).every(istAngegeben))).toHaveLength(1);
});

test('„Neue Packung“ ist offen, aber nicht eingemahlen, und jeder andere Stand räumt sie ab', async () => {
	for (const [stand, figuren] of Object.entries(INHALT)) {
		await beispielstandLaden('neue-packung');
		expect(inhalt().zeilen).toMatchObject({ bohne: 2, packung: 3 });
		await beispielstandLaden(stand as Beispielstand);
		expect(inhalt(), stand).toEqual({ figuren, zeilen: { person: 2 } });
	}

	await beispielstandLaden('neue-packung');
	const frisch = inhalt();
	await beispielstandLaden('volles-regal');
	await beispielstandLaden('neue-packung');
	expect(inhalt()).toEqual(frisch);
	expect(frisch.figuren).toEqual(BOHNE_UND_TROPFEN);
	expect(ueberblick()).toMatchObject([
		{ bestellungen: [], duelle: [] },
		{ bestellungen: [{ getraenk: 'milchgetraenk', zustand: 'nachtragen' }], duelle: [] }
	]);

	const [nordlicht, kiruna] = search();
	expect(nordlicht).toMatchObject({ name: 'Nordlicht', state: 'open', unopenedBags: 0 });
	expect(kiruna).toMatchObject({ name: 'Kiruna', state: 'unopened', unopenedBags: 1 });
	expect(
		rezept({ kuerzel: 'G', bohneId: nordlicht?.id ?? 0, getraenk: 'milchgetraenk' })
	).toMatchObject({
		beste: { mahlgrad: 21 },
		packung: {
			id: nordlicht?.openBagId,
			eingemahlen: false,
			letzteAenderung: { von: 20, auf: 21, grund: 'neue-packung' }
		}
	});
});

test('„Alltag“ enthält zwei Wochen voller Shots, und jeder andere Stand räumt sie ab', async () => {
	vi.setSystemTime('2026-12-24T12:00:00+01:00');
	for (const [stand, figuren] of Object.entries(INHALT)) {
		await beispielstandLaden('alltag');
		expect(inhalt().zeilen).toMatchObject({ bohne: 1, packung: 1 });
		await beispielstandLaden(stand as Beispielstand);
		expect(inhalt(), stand).toEqual({ figuren, zeilen: { person: 2 } });
	}

	await beispielstandLaden('volles-regal');
	await beispielstandLaden('alltag');
	expect(inhalt().figuren).toEqual(BOHNE_UND_TROPFEN);
	const [kiruna, ...weitere] = search();
	expect(kiruna).toMatchObject({ state: 'open' });
	expect(weitere).toEqual([]);

	const shots = verlauf().flatMap(({ id }) => shot(id) ?? []);
	expect(shots.length).toBeGreaterThanOrEqual(27);
	expect(shots.length).toBeLessThanOrEqual(33);
	expect(new Set(shots.map(({ kuerzel }) => kuerzel))).toEqual(new Set(['G', 'H']));
	const tage = new Set(shots.map(({ zeitpunkt }) => tagesname(zeitpunkt, new Date())));
	expect([...tage].slice(0, 2)).toEqual(['Heute', 'Gestern']);
	expect(tage.size).toBeGreaterThanOrEqual(14);

	expect(shots.filter(({ kurve }) => kurve).length).toBeGreaterThan(20);
	expect(shots.filter(({ auffaellig }) => auffaellig)).toHaveLength(1);
	expect(shots.filter(({ verunglueckt }) => verunglueckt)).toHaveLength(1);
	expect(herausgenommene()).toHaveLength(1);
	const ohneKurve = shots.filter(({ kurve }) => !kurve);
	expect(ohneKurve).toMatchObject([
		{ ertrag: null, laufzeit: null, sekundenDisplay: null },
		{ laufzeit: null, sekundenDisplay: 28, werteVon: 'hand' }
	]);

	const [offenes, ...andere] = ueberblick().flatMap(({ duelle }) => duelle);
	expect(andere).toEqual([]);
	for (const id of [offenes?.shotId, offenes?.vergleichsShotId]) {
		expect(shot(id ?? '')?.kurve).not.toBeNull();
	}
	expect(
		rezept({ kuerzel: 'G', bohneId: kiruna?.id ?? 0, getraenk: 'milchgetraenk' })?.packung
	).toMatchObject({ eingemahlen: true, vorschlag: null });
});

test('„Zeugnisse“ enthält zehn Bohnen und fragt nach Nordlicht, und jeder andere Stand räumt sie ab', async () => {
	for (const [stand, figuren] of Object.entries(INHALT)) {
		await beispielstandLaden('zeugnisse');
		expect(inhalt().zeilen).toMatchObject({ bohne: 10, packung: 12, zeugnis: 20 });
		await beispielstandLaden(stand as Beispielstand);
		expect(inhalt(), stand).toEqual({ figuren, zeilen: { person: 2 } });
	}

	await beispielstandLaden('zeugnisse');
	const jetzt = new Date();
	const mitPackung = (name: string) =>
		rebuyVerdicts().find(({ beanId: bohneId }) => bean(bohneId)?.name === name);
	const nordlicht = mitPackung('Nordlicht');
	const kiruna = mitPackung('Kiruna');
	const traumbohnen = rebuyVerdicts().flatMap(({ beanId: bohneId, persons: personen }) =>
		personen.flatMap(({ initial: kuerzel, isDreamBean: istTraumbohne }) =>
			istTraumbohne ? `${kuerzel}: ${bean(bohneId)?.name}` : []
		)
	);
	expect(traumbohnen).toEqual(['H: Sternwarte']);
	expect(nordlicht?.persons).toMatchObject([
		{ initial: 'G', rebuyVerdict: null, previousVerdict: 'immer-wieder' },
		{ initial: 'H', rebuyVerdict: null, previousVerdict: null }
	]);
	expect(search()).toMatchObject([
		{ name: 'Nordlicht', state: 'finished' },
		{ name: 'Kiruna', state: 'open' },
		...Array.from({ length: 8 }, () => ({ state: 'finished' }))
	]);
	const { bagId: packungId } = nordlicht?.persons[0] ?? {};
	const kirunasPackung = kiruna?.persons[0]?.bagId ?? 0;
	expect(reviewsFor(kirunasPackung)?.persons).toMatchObject([
		{ initial: 'G', source: 'claude', isComplete: true },
		{ initial: 'H', position: null, rebuyVerdict: null }
	]);
	expect(validShots({ initial: 'G', bagId: kirunasPackung })).toHaveLength(6);
	expect(validShots({ initial: 'H', bagId: kirunasPackung })).toHaveLength(5);

	for (const [kuerzel, fruehere] of [
		['G', 10],
		['H', 8]
	] as const) {
		expect(openReviews({ initial: kuerzel })).toMatchObject([
			{ bagId: packungId, isComplete: false }
		]);
		expect(tasteMap({ initial: kuerzel, withoutBagId: packungId })).toHaveLength(fruehere);
		const vonClaude = rebuyVerdicts()
			.filter((eine) => eine.beanId !== kiruna?.beanId)
			.flatMap(({ persons: personen }) => personen.filter((person) => person.initial === kuerzel))
			.flatMap((person) => reviewsFor(person.bagId)?.persons ?? [])
			.filter((person) => person.initial === kuerzel && person.source === 'claude');
		expect(vonClaude, kuerzel).toHaveLength(1);
	}
	const steckbriefe = ['G', 'H'].map((kuerzel) => myTaste({ initial: kuerzel }).tastePortrait);
	expect(steckbriefe).toMatchObject([
		{ beanCount: 9, newerReviews: 1 },
		{ beanCount: 8, newerReviews: 0 }
	]);
	expect(steckbriefe.map((einer) => einer?.sentences.length)).toEqual([6, 2]);
	expect(mitNachfragen(stand(jetzt), jetzt).personen).toMatchObject([
		{ nachzutragende: [], nachfragen: { duell: null, regler: null, hinweis: null } },
		{ nachzutragende: [], nachfragen: { duell: null, regler: null, hinweis: null } }
	]);
	const shotsVonGiang = validShots({ initial: 'G', bagId: packungId ?? 0 });
	expect(shotsVonGiang.some(({ id }) => duell(id, jetzt)?.urteil === 'besser')).toBe(true);
	expect(shotsVonGiang.some(({ staerke }) => staerke !== null)).toBe(true);
});

test('„Erster Geschmack“ und „Hundert Bohnen“ füllen die Geschmackskarte, und jeder andere Stand räumt sie ab', async () => {
	const geschmackVon = (kuerzel: string) => {
		const {
			beans: bohnen,
			favoriteCorners: lieblingsecken,
			tastePortrait: steckbrief
		} = myTaste({ initial: kuerzel });
		const liebste = bohnen.filter(({ rebuyVerdict: kaufurteil }) => kaufurteil === 'immer-wieder');
		const ausreisser = liebste.length - lieblingsecken.flat().length;
		return { bohnen: bohnen.length, ecken: lieblingsecken.length, ausreisser, steckbrief };
	};
	const laden = async (stand: Beispielstand) => {
		await beispielstandLaden(stand);
		return {
			...inhalt(),
			personen: ['G', 'H'].map(geschmackVon),
			angaben: search(),
			vonGiang: myTaste({ initial: 'G' }).beans.map(
				({ bean: bohne, position: stelle, rebuyVerdict: kaufurteil }) => ({
					bohne,
					stelle,
					kaufurteil
				})
			)
		};
	};
	const geladene = [];
	for (const [stand, figuren] of Object.entries(INHALT)) {
		const erster = await laden('erster-geschmack');
		expect(erster).toMatchObject({ figuren: BOHNE_UND_TROPFEN, zeilen: { bohne: 5, zeugnis: 5 } });
		expect(erster.personen).toEqual([
			{ bohnen: 5, ecken: 1, ausreisser: 1, steckbrief: null },
			{ bohnen: 0, ecken: 0, ausreisser: 0, steckbrief: null }
		]);
		await beispielstandLaden(stand as Beispielstand);
		expect(inhalt(), stand).toEqual({ figuren, zeilen: { person: 2 } });

		geladene.push(await laden('hundert-bohnen'));
		await beispielstandLaden(stand as Beispielstand);
		expect(inhalt(), stand).toEqual({ figuren, zeilen: { person: 2 } });
	}

	geladene.push(await laden('hundert-bohnen'));
	const [hundert, nochmal] = geladene;
	if (!hundert) throw new Error('„Hundert Bohnen“ wurde nie geladen');
	expect(nochmal?.vonGiang).toEqual(hundert.vonGiang);
	expect(hundert).toMatchObject({
		figuren: BOHNE_UND_TROPFEN,
		zeilen: { bohne: 100, zeugnis: 130 },
		personen: [
			{ bohnen: 100, ecken: 2, ausreisser: 1 },
			{ bohnen: 30, ecken: 1 }
		]
	});
	const jeStelle = Map.groupBy(hundert.vonGiang, ({ stelle }) => JSON.stringify(stelle));
	const gleiche = [...jeStelle.values()].map(({ length }) => length);
	expect(gleiche.filter((anzahl) => anzahl > 1)).toEqual([3]);
	const { angaben } = hundert;
	expect(new Set(angaben.map(({ roastLevel: roestgrad }) => roestgrad)).size).toBe(3);
	expect(new Set(angaben.map(({ processing: aufbereitung }) => aufbereitung)).size).toBe(6);
	const erdteile = angaben.map(({ origin: herkunft }) =>
		herkunft.map((land) => LAENDER.find((eines) => eines.land === land)?.erdteil ?? null)
	);
	const einheitlich = erdteile.filter((dortige) => new Set(dortige).size === 1).flat();
	expect(new Set(einheitlich).size).toBe(4);
	expect(erdteile.some((dortige) => dortige.length === 0)).toBe(true);
	expect(erdteile.some((dortige) => new Set(dortige).size > 1)).toBe(true);
});

async function vollStellen() {
	await beispielstandLaden('leer');
	figurWaehlen('G', 'tropfen');
	figurWaehlen('H', 'bohne');
	neuePackungAnlegen(new Date());
}

function inhalt() {
	const tabellen = database()
		.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT GLOB 'sqlite_*'")
		.pluck()
		.all()
		.map(String);
	const zeilen = tabellen.map((tabelle) => [
		tabelle,
		database().prepare(`SELECT count(*) FROM ${tabelle}`).pluck().get()
	]);
	return {
		figuren: Object.fromEntries(ueberblick().map(({ kuerzel, figur }) => [kuerzel, figur])),
		zeilen: Object.fromEntries(zeilen.filter(([, anzahl]) => anzahl !== 0))
	};
}

test('„Neue Packung“ lässt sich mit zwei Kurven einmahlen, und bei „Bohne gealtert“ steht das Mitrücken an', async () => {
	const milchgetraenkVon = (kuerzel: string) => {
		const wahl = { kuerzel, bohneId: search()[0]?.id ?? 0, getraenk: 'milchgetraenk' } as const;
		const { beste, packung } = rezept(wahl) ?? {};
		if (!beste || !packung) throw new Error(`${kuerzel} hat kein Milchgetränk mit Nordlicht`);
		return { beste, packung };
	};

	await beispielstandLaden('neue-packung');
	const trinken = (id: string, ertrag: number, laufzeit: number) => {
		const { beste, packung } = milchgetraenkVon('G');
		const jetzt = new Date();
		shotEintragen({
			id,
			rezeptversionId: beste.id,
			packungId: packung.id,
			bestellungId: null,
			zeitpunkt: jetzt,
			mahlgrad: beste.mahlgrad ?? 0,
			dosis: beste.dosis,
			ertrag,
			laufzeit,
			sekundenDisplay: null,
			werteVon: 'waage',
			kurve: null,
			quelle: 'app',
			jetzt
		});
	};
	trinken('schnelle-kurve', 44, 7.8);
	const { beste, packung } = milchgetraenkVon('G');
	expect(packung).toMatchObject({ eingemahlen: false, vorschlag: { begruendung: 'zu-schnell' } });
	mahlgradEintragen({
		rezeptversionId: beste.id,
		packungId: packung.id,
		vorschlagId: packung.vorschlag?.id ?? null,
		kuerzel: 'G',
		mahlgrad: packung.vorschlag?.auf ?? 0,
		quelle: 'app',
		jetzt: new Date()
	});
	trinken('normale-kurve', 35.6, 11.8);
	expect(milchgetraenkVon('G').packung).toMatchObject({ eingemahlen: true, vorschlag: null });

	await beispielstandLaden('bohne-gealtert');
	const zahlen = (kuerzel: string) => milchgetraenkVon(kuerzel).packung.vorschlag;
	expect(milchgetraenkVon('G').packung.eingemahlen).toBe(true);
	expect(zahlen('G')).toMatchObject({ begruendung: 'zu-schnell', von: 21, auf: 20 });
	expect(zahlen('H')).toMatchObject({ begruendung: 'zu-schnell', von: 24, auf: 23 });
	expect(ueberblick().flatMap(({ bestellungen }) => bestellungen)).toEqual([]);
});

test('„Langer Verlauf“ hat 500 Shots, und Giangs geändertes Milchgetränk wartet noch', async () => {
	await beispielstandLaden('langer-verlauf');
	const shots = verlauf();
	expect(shots).toHaveLength(500);
	expect(shots.every(({ staerke, geschmack }) => staerke !== null && geschmack !== null)).toBe(
		true
	);
	expect(
		shots.filter(({ kuerzel, getraenk }) => kuerzel === 'G' && getraenk === 'milchgetraenk').length
	).toBeGreaterThanOrEqual(300);
	const vorZweiTagen = Date.now() - 2 * TAG;
	expect(shots.filter(({ zeitpunkt }) => zeitpunkt.getTime() > vorZweiTagen).length).toBe(6);
	const [kiruna] = search();
	const giangs = { kuerzel: 'G', bohneId: kiruna?.id ?? 0, getraenk: 'milchgetraenk' } as const;
	expect(naechsteVersion(giangs, new Date())).toMatchObject({ grund: 'von-hand' });
});
