import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { tagesname } from '#lib/datum.ts';
import { istGrossregion, LAENDER } from '#lib/laender.ts';
import { bohne, suchen } from '#lib/server/bohnenkatalog/index.ts';
import { datenbank, datenbankStarten } from '#lib/server/datenbank/index.ts';
import {
	geschmackskarte,
	gueltigeShots,
	kaufurteile,
	meinGeschmack,
	offeneZeugnisse,
	zeugnisseVon
} from '#lib/server/geschmack/index.ts';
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

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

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
		zeilen: { person: 2, bohne: 1, packung: 1, rezept: 1, rezeptversion: 1, shot: 1 }
	});
	datenbank().exec(`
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
	const alle = suchen().map((gefundene) => ({ ...gefundene, ...bohne(gefundene.id) }));
	const im = (zustand: string) => alle.filter((eine) => eine.zustand === zustand);
	const mitBild = alle.filter(({ bildVom }) => bildVom).map(({ name }) => name);
	expect(mitBild.sort()).toEqual(['Kiruna', 'Leuchtturm', 'Nordlicht']);
	const verschiedene = (werte: string[]) => new Set(werte).size;
	expect(['offen', 'im-schrank', 'getrunken'].map((zustand) => im(zustand).length)).toEqual([
		2, 9, 10
	]);
	expect(im('offen').map(({ imSchrank }) => imSchrank)).toContain(1);
	expect([...im('offen'), ...im('getrunken')].every(({ hatShots }) => hatShots)).toBe(true);
	expect(ueberblick()).toMatchObject([
		{ figur: 'bohne', bestellungen: [] },
		{ figur: 'tropfen', bestellungen: [] }
	]);

	expect(verschiedene(alle.map(({ roestgrad }) => roestgrad))).toBe(3);
	expect(verschiedene(alle.map(({ pastellfarbe }) => pastellfarbe))).toBe(8);
	const laender = alle
		.flatMap(({ herkunft }) => herkunft)
		.filter((herkunft) => !istGrossregion(herkunft));
	const kaffeelaender = LAENDER.filter(({ erdteil }) => erdteil).map(({ land }) => land);
	expect(verschiedene(laender)).toBeGreaterThanOrEqual(12);
	expect(laender.some((land) => !kaffeelaender.includes(land))).toBe(true);
	expect(alle.filter(({ herkunft }) => herkunft.length > 1).length).toBeGreaterThanOrEqual(2);
	const nurAusGrossregionen = alle.filter(
		({ herkunft }) => herkunft.length > 0 && herkunft.every(istGrossregion)
	);
	expect(nurAusGrossregionen).toHaveLength(1);
	const ohneAngaben = alle.filter((eine) => !eine.roesterei && eine.herkunft.length === 0);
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

	const [nordlicht, kiruna] = suchen();
	expect(nordlicht).toMatchObject({ name: 'Nordlicht', zustand: 'offen', imSchrank: 0 });
	expect(kiruna).toMatchObject({ name: 'Kiruna', zustand: 'im-schrank', imSchrank: 1 });
	expect(
		rezept({ kuerzel: 'G', bohneId: nordlicht?.id ?? 0, getraenk: 'milchgetraenk' })
	).toMatchObject({
		beste: { mahlgrad: 21 },
		packung: {
			id: nordlicht?.offenePackungId,
			eingemahlen: false,
			letzteAenderung: { von: 20, auf: 21, grund: 'neue-packung' }
		}
	});
});

test('„Alltag“ enthält zwei Wochen voller Shots, und jeder andere Stand räumt sie ab', async () => {
	for (const [stand, figuren] of Object.entries(INHALT)) {
		await beispielstandLaden('alltag');
		expect(inhalt().zeilen).toMatchObject({ bohne: 1, packung: 1 });
		await beispielstandLaden(stand as Beispielstand);
		expect(inhalt(), stand).toEqual({ figuren, zeilen: { person: 2 } });
	}

	await beispielstandLaden('volles-regal');
	await beispielstandLaden('alltag');
	expect(inhalt().figuren).toEqual(BOHNE_UND_TROPFEN);
	const [kiruna, ...weitere] = suchen();
	expect(kiruna).toMatchObject({ zustand: 'offen' });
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
		kaufurteile().find(({ bohneId }) => bohne(bohneId)?.name === name);
	const nordlicht = mitPackung('Nordlicht');
	const kiruna = mitPackung('Kiruna');
	const traumbohnen = kaufurteile().flatMap(({ bohneId, personen }) =>
		personen.flatMap(({ kuerzel, istTraumbohne }) =>
			istTraumbohne ? `${kuerzel}: ${bohne(bohneId)?.name}` : []
		)
	);
	expect(traumbohnen).toEqual(['H: Sternwarte']);
	expect(nordlicht?.personen).toMatchObject([
		{ kuerzel: 'G', kaufurteil: null, zuletzt: 'immer-wieder' },
		{ kuerzel: 'H', kaufurteil: null, zuletzt: null }
	]);
	expect(suchen()).toMatchObject([
		{ name: 'Nordlicht', zustand: 'getrunken' },
		{ name: 'Kiruna', zustand: 'offen' },
		...Array.from({ length: 8 }, () => ({ zustand: 'getrunken' }))
	]);
	const { packungId } = nordlicht?.personen[0] ?? {};
	const kirunasPackung = kiruna?.personen[0]?.packungId ?? 0;
	expect(zeugnisseVon(kirunasPackung)?.personen).toMatchObject([
		{ kuerzel: 'G', quelle: 'claude', istVollstaendig: true },
		{ kuerzel: 'H', stelle: null, kaufurteil: null }
	]);
	expect(gueltigeShots({ kuerzel: 'G', packungId: kirunasPackung })).toHaveLength(6);
	expect(gueltigeShots({ kuerzel: 'H', packungId: kirunasPackung })).toHaveLength(5);

	for (const [kuerzel, fruehere] of [
		['G', 10],
		['H', 8]
	] as const) {
		expect(offeneZeugnisse({ kuerzel })).toMatchObject([{ packungId, istVollstaendig: false }]);
		expect(geschmackskarte({ kuerzel, ohnePackungId: packungId })).toHaveLength(fruehere);
		const vonClaude = kaufurteile()
			.filter((eine) => eine.bohneId !== kiruna?.bohneId)
			.flatMap(({ personen }) => personen.filter((person) => person.kuerzel === kuerzel))
			.flatMap((person) => zeugnisseVon(person.packungId)?.personen ?? [])
			.filter((person) => person.kuerzel === kuerzel && person.quelle === 'claude');
		expect(vonClaude, kuerzel).toHaveLength(1);
	}
	const steckbriefe = ['G', 'H'].map((kuerzel) => meinGeschmack({ kuerzel }).steckbrief);
	expect(steckbriefe).toMatchObject([
		{ zahlDerBohnen: 9, neuereZeugnisse: 1 },
		{ zahlDerBohnen: 8, neuereZeugnisse: 0 }
	]);
	expect(steckbriefe.map((einer) => einer?.saetze.length)).toEqual([6, 2]);
	expect(mitNachfragen(stand(jetzt), jetzt).personen).toMatchObject([
		{ nachzutragende: [], nachfragen: { duell: null, regler: null, hinweis: null } },
		{ nachzutragende: [], nachfragen: { duell: null, regler: null, hinweis: null } }
	]);
	const shotsVonGiang = gueltigeShots({ kuerzel: 'G', packungId: packungId ?? 0 });
	expect(shotsVonGiang.some(({ id }) => duell(id, jetzt)?.urteil === 'besser')).toBe(true);
	expect(shotsVonGiang.some(({ staerke }) => staerke !== null)).toBe(true);
});

test('„Erster Geschmack“ und „Hundert Bohnen“ füllen die Geschmackskarte, und jeder andere Stand räumt sie ab', async () => {
	const geschmackVon = (kuerzel: string) => {
		const { bohnen, lieblingsecken, steckbrief } = meinGeschmack({ kuerzel });
		const liebste = bohnen.filter(({ kaufurteil }) => kaufurteil === 'immer-wieder');
		const ausreisser = liebste.length - lieblingsecken.flat().length;
		return { bohnen: bohnen.length, ecken: lieblingsecken.length, ausreisser, steckbrief };
	};
	const laden = async (stand: Beispielstand) => {
		await beispielstandLaden(stand);
		return {
			...inhalt(),
			personen: ['G', 'H'].map(geschmackVon),
			angaben: suchen(),
			vonGiang: meinGeschmack({ kuerzel: 'G' }).bohnen.map(({ bohne, stelle, kaufurteil }) => ({
				bohne,
				stelle,
				kaufurteil
			}))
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
	expect(new Set(angaben.map(({ roestgrad }) => roestgrad)).size).toBe(3);
	expect(new Set(angaben.map(({ aufbereitung }) => aufbereitung)).size).toBe(6);
	const erdteile = angaben.map(({ herkunft }) =>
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
	datenbank().exec(`
		BEGIN;
		PRAGMA defer_foreign_keys = ON;
		INSERT INTO bohne (id, name, roestgrad, entkoffeiniert, geschmackswoerter, pastellfarbe, quelle, angelegt_am)
		VALUES (1, 'Nordlicht', 'mittel', 0, '[]', '#ffd3e1', 'person', '2026-12-01');
		INSERT INTO packung (id, bohne_id, angelegt_am, eingemahlen_shot_id)
		VALUES (1, 1, '2026-12-01', 'shot-1');
		INSERT INTO rezept (id, person_id, bohne_id, getraenk, herkunft, start_rezeptversion_id, angelegt_am)
		VALUES (1, 1, 1, 'milchgetraenk', 'person', 1, '2026-12-01');
		INSERT INTO rezeptversion (id, rezept_id, nummer, dosis, verhaeltnis, temperatur, druckverlauf, mahlgrad_abstand, herkunft, angelegt_am)
		VALUES (1, 1, 1, 18, 2, 93, '[]', 0, 'person', '2026-12-01');
		INSERT INTO shot (id, rezeptversion_id, packung_id, zeitpunkt, mahlgrad, dosis, werte_von, verunglueckt, kein_shot, nur_verlauf, quelle)
		VALUES ('shot-1', 1, 1, '2026-12-01', 14.5, 18, 'waage', 0, 0, 0, 'person');
		COMMIT;`);
}

function inhalt() {
	const tabellen = datenbank()
		.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT GLOB 'sqlite_*'")
		.pluck()
		.all()
		.map(String);
	const zeilen = tabellen.map((tabelle) => [
		tabelle,
		datenbank().prepare(`SELECT count(*) FROM ${tabelle}`).pluck().get()
	]);
	return {
		figuren: Object.fromEntries(ueberblick().map(({ kuerzel, figur }) => [kuerzel, figur])),
		zeilen: Object.fromEntries(zeilen.filter(([, anzahl]) => anzahl !== 0))
	};
}

test('„Neue Packung“ lässt sich mit zwei Kurven einmahlen, und bei „Bohne gealtert“ steht das Mitrücken an', async () => {
	const milchgetraenkVon = (kuerzel: string) => {
		const wahl = { kuerzel, bohneId: suchen()[0]?.id ?? 0, getraenk: 'milchgetraenk' } as const;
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
	expect(
		shots.filter(({ kuerzel, getraenk }) => kuerzel === 'G' && getraenk === 'milchgetraenk').length
	).toBeGreaterThanOrEqual(300);
	const vorZweiTagen = Date.now() - 2 * 24 * 60 * 60 * 1000;
	expect(shots.filter(({ zeitpunkt }) => zeitpunkt.getTime() > vorZweiTagen).length).toBe(6);
	const [kiruna] = suchen();
	const giangs = { kuerzel: 'G', bohneId: kiruna?.id ?? 0, getraenk: 'milchgetraenk' } as const;
	expect(naechsteVersion(giangs, new Date())).toMatchObject({ grund: 'von-hand' });
});
