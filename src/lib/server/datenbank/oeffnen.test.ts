import Database from 'better-sqlite3';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { migrationenImRepo, type Migration } from './migrationen';
import { datenbankOeffnen } from './oeffnen';

let ordner: string;
let pfad: string;
const offen: Database.Database[] = [];

beforeEach(() => {
	ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	pfad = join(ordner, 'bohnzo.sqlite');
});

afterEach(() => {
	for (const db of offen.splice(0)) db.close();
	rmSync(ordner, { recursive: true });
});

function merken(db: Database.Database) {
	offen.push(db);
	return db;
}

async function starten(migrationen?: Migration[], datei = pfad) {
	return merken(await datenbankOeffnen(datei, migrationen));
}

const bisStand = (stand: number) =>
	migrationenImRepo.filter(({ datei }) => parseInt(datei) <= stand);

function tabellen(db: Database.Database) {
	return db
		.prepare(
			"SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT GLOB 'sqlite_*' ORDER BY name"
		)
		.pluck()
		.all();
}

test('eine leere Datei bekommt genau die 19 Tabellen und den höchsten Stand im Repo', async () => {
	const db = await starten();

	expect(tabellen(db)).toEqual([
		'beste_wechsel',
		'bestellung',
		'bohne',
		'bohne_bild',
		'bohne_land',
		'duell',
		'fellow_profil',
		'kurve',
		'mahlgrad_aenderung',
		'mahlgrad_vorschlag',
		'packung',
		'person',
		'rezept',
		'rezeptversion',
		'shot',
		'startvorschlag',
		'steckbrief',
		'uebliche_laufzeit',
		'zeugnis'
	]);
	const nummern = readdirSync(join(import.meta.dirname, 'migrationen')).map((datei) =>
		Number(datei.slice(0, 4))
	);
	expect(db.pragma('user_version', { simple: true })).toBe(Math.max(...nummern));
});

const NOTIZ: Migration = {
	datei: '0001-notiz.sql',
	sql: "CREATE TABLE notiz (text TEXT); INSERT INTO notiz VALUES ('alt')"
};

function folgende(nummer: number, sql = `CREATE TABLE t${nummer} (id INTEGER)`): Migration {
	return { datei: `000${nummer}-t${nummer}.sql`, sql };
}

function kopien(datei = pfad) {
	const kopienordner = join(ordner, 'kopien', basename(datei));
	return existsSync(kopienordner) ? readdirSync(kopienordner).sort() : [];
}

function kopieLesen(name: string | undefined) {
	return merken(new Database(join(ordner, 'kopien', basename(pfad), String(name))));
}

function inhalt(db: Database.Database) {
	return {
		stand: db.pragma('user_version', { simple: true }),
		tabellen: tabellen(db),
		notizen: db.prepare('SELECT text FROM notiz').pluck().all()
	};
}

type Zeile = Record<string, string | number | null>;

const AM = '2026-12-24T08:12:00.000Z';
const WERTE = { dosis: 18, verhaeltnis: 2, temperatur: 93.5, druckverlauf: '{}' };

const GUELTIGE_ZEILEN: Record<string, Zeile> = {
	person: { id: 3, name: 'Gast', kuerzel: 'X', figur: 'keks' },
	bohne: {
		id: 1,
		name: 'Sidamo',
		roestgrad: 'hell',
		entkoffeiniert: 0,
		geschmackswoerter: '[]',
		pastellfarbe: 'rosa',
		quelle: 'app',
		angelegt_am: AM
	},
	bohne_land: { bohne_id: 1, land: 'ET' },
	startvorschlag: { bohne_id: 1, art: 'milch', ...WERTE, begruendung: 'hell', angelegt_am: AM },
	packung: { id: 1, bohne_id: 1, angelegt_am: AM, geoeffnet_am: AM },
	rezept: {
		id: 1,
		person_id: 1,
		bohne_id: 1,
		getraenk: 'espresso',
		herkunft: 'app',
		angelegt_am: AM
	},
	rezeptversion: {
		id: 1,
		rezept_id: 1,
		nummer: 1,
		...WERTE,
		mahlgrad_abstand: 0.5,
		herkunft: 'start',
		angelegt_am: AM
	},
	bestellung: {
		id: 1,
		person_id: 1,
		rezeptversion_id: 1,
		packung_id: 1,
		angetippt_am: AM,
		zustand: 'aktiv'
	},
	shot: {
		id: 'a',
		rezeptversion_id: 1,
		packung_id: 1,
		bestellung_id: 1,
		zeitpunkt: AM,
		mahlgrad: 20.5,
		dosis: 18,
		werte_von: 'waage',
		verunglueckt: 0,
		kein_shot: 0,
		nur_verlauf: 0,
		quelle: 'app'
	},
	kurve: { shot_id: 'a', punkte: '[]' },
	duell: { id: 1, shot_id: 'a', vergleichs_shot_id: 'a', zaehlt: 1, zaehlt_doch: 0, quelle: 'app' },
	mahlgrad_aenderung: {
		id: 1,
		packung_id: 1,
		auf: 20,
		quelle: 'app',
		grund: 'erster',
		geaendert_am: AM
	},
	mahlgrad_vorschlag: {
		id: 1,
		packung_id: 1,
		striche: -0.5,
		herkunft: 'app',
		begruendung: 'zu schnell',
		zustand: 'offen',
		angelegt_am: AM
	},
	beste_wechsel: { id: 1, rezeptversion_id: 1, grund: 'start', gewechselt_am: AM },
	uebliche_laufzeit: { id: 1, shot_id: 'a', grund: 'erster', gesetzt_am: AM },
	fellow_profil: { person_id: 1, getraenk: 'espresso', fellow_id: 'f1', angetippt_am: AM },
	zeugnis: {
		person_id: 1,
		packung_id: 1,
		spaeter_gesagt: 0,
		wird_gefragt: 1,
		quelle: 'app',
		geaendert_am: AM
	},
	steckbrief: {
		person_id: 1,
		ueberschrift: 'Fruchtig',
		text: 'Mag es hell',
		zahl_der_bohnen: 1,
		geschrieben_am: AM
	}
};

function eintragenIn(db: Database.Database) {
	return (tabelle: string, anders: Zeile = {}, befehl = 'INSERT') => {
		const zeile = { ...GUELTIGE_ZEILEN[tabelle], ...anders };
		const spalten = Object.keys(zeile);
		const namen = spalten.join(', ');
		const werte = spalten.map((spalte) => `@${spalte}`).join(', ');
		return db.prepare(`${befehl} INTO ${tabelle} (${namen}) VALUES (${werte})`).run(zeile);
	};
}

test('Migration 2 behält alle Zeilen und Regeln, nur Kennungen kehren danach nie zurück', async () => {
	const alt = await starten(bisStand(1));
	const eintragen = eintragenIn(alt);
	for (const tabelle of Object.keys(GUELTIGE_ZEILEN)) {
		eintragen(tabelle, tabelle === 'fellow_profil' ? { rezeptversion_id: 1 } : {});
	}
	alt.exec(`INSERT INTO bohne_bild VALUES (1, x'00', 'image/webp', '${AM}')`);
	eintragen('rezeptversion', { id: 7, nummer: 2, vorgaenger_id: 1, begruendung: 'Mutig' });
	const vorher = { zeilen: alleZeilen(alt), regeln: alleRegeln(alt) };
	expect(Object.values(vorher.zeilen).every((zeilen) => zeilen.length > 0)).toBe(true);
	alt.close();

	const neu = await starten(bisStand(2));
	expect(alleZeilen(neu)).toEqual(vorher.zeilen);
	const loeschregeln = vorher.regeln.fellow_profil?.fremdschluessel.map((einer) =>
		einer.from === 'rezeptversion_id' ? { ...einer, on_delete: 'SET NULL' } : einer
	);
	expect(alleRegeln(neu)).toEqual({
		...vorher.regeln,
		fellow_profil: { ...vorher.regeln.fellow_profil, fremdschluessel: loeschregeln }
	});

	neu.exec('DELETE FROM rezeptversion WHERE id = 7');
	const { lastInsertRowid } = neu
		.prepare(
			`INSERT INTO rezeptversion SELECT NULL, rezept_id, 3, id, dosis, verhaeltnis, temperatur,
				druckverlauf, mahlgrad_abstand, herkunft, begruendung, erwartete_laufzeit, angelegt_am, NULL
			FROM rezeptversion WHERE id = 1`
		)
		.run();
	expect(lastInsertRowid).toBe(8);
});

test('Migration 3 lässt jedes Zeugnis, wie es ist, und kennt die Herkunft alter Kaufurteile nicht', async () => {
	const alt = await starten(bisStand(2));
	const eintragen = eintragenIn(alt);
	const stelle = { schokoladig_fruchtig: 0.3, mild_kraeftig: 0.7 };
	for (const tabelle of ['bohne', 'packung']) eintragen(tabelle);
	eintragen('packung', { id: 2, leer_am: AM });
	eintragen('zeugnis', { ...stelle, kaufurteil: 'gern-mal', quelle: 'claude' });
	eintragen('zeugnis', { person_id: 2, kaufurteil: 'immer-wieder', wird_gefragt: 0 });
	eintragen('zeugnis', { packung_id: 2, ...stelle, spaeter_gesagt: 1 });
	const zeugnisse = (db: Database.Database) => db.prepare('SELECT * FROM zeugnis').all();
	const vorher = zeugnisse(alt).map((zeile) => ({ ...Object(zeile), kaufurteil_quelle: null }));
	expect(vorher).toHaveLength(3);
	alt.close();

	expect(zeugnisse(await starten())).toEqual(vorher);
});

function alleZeilen(db: Database.Database) {
	return Object.fromEntries(
		tabellen(db).map((tabelle): [string, unknown[]] => [
			String(tabelle),
			db.prepare(`SELECT * FROM ${String(tabelle)}`).all()
		])
	);
}

function alleRegeln(db: Database.Database) {
	const lesen = (sql: string, tabelle: unknown) =>
		db.prepare<unknown[], Record<string, unknown>>(sql).all(tabelle);
	return Object.fromEntries(
		tabellen(db).map((tabelle) => [
			String(tabelle),
			{
				spalten: lesen('SELECT * FROM pragma_table_info(?)', tabelle),
				fremdschluessel: lesen('SELECT * FROM pragma_foreign_key_list(?)', tabelle),
				eindeutig: lesen(
					`SELECT i."unique", i.origin, i.partial, s.name
					FROM pragma_index_list(?) i JOIN pragma_index_info(i.name) s ORDER BY i.name, s.seqno`,
					tabelle
				),
				indizesUndTrigger: lesen(
					"SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL AND type <> 'table' AND tbl_name = ? ORDER BY name",
					tabelle
				)
			}
		])
	);
}

test('jede Regel der Tabellen lehnt den verbotenen Eintrag ab und lässt den Nachbarn zu', async () => {
	const db = await starten();
	const eintragen = eintragenIn(db);
	const bild = db.prepare(`INSERT INTO bohne_bild VALUES (?, x'00', 'image/webp', '${AM}')`);

	for (const tabelle of Object.keys(GUELTIGE_ZEILEN)) eintragen(tabelle);
	bild.run(1);

	const doppelt: [string, Zeile][] = [
		['person', { id: 4, figur: null }],
		['person', { id: 4, kuerzel: 'Y' }],
		['bohne_land', {}],
		['startvorschlag', {}],
		['packung', { id: 2 }],
		['mahlgrad_vorschlag', { id: 2 }],
		['rezept', { id: 2 }],
		['bestellung', { id: 2, person_id: 2 }],
		['shot', { bestellung_id: null }],
		['shot', { id: 'b' }],
		['kurve', {}],
		['duell', { id: 2 }],
		['fellow_profil', { fellow_id: 'f2' }],
		['fellow_profil', { person_id: 2 }],
		['zeugnis', {}],
		['steckbrief', {}]
	];
	for (const [tabelle, anders] of doppelt) {
		expect(() => eintragen(tabelle, anders), tabelle).toThrow(/UNIQUE/);
	}
	expect(() => bild.run(1)).toThrow(/UNIQUE/);

	eintragen('person', { id: 4, kuerzel: 'Y', figur: null });
	eintragen('bohne', { id: 2 });
	eintragen('bohne_land', { land: 'KE' });
	eintragen('bohne_land', { bohne_id: 2 });
	eintragen('startvorschlag', { art: 'espresso' });
	eintragen('startvorschlag', { bohne_id: 2 });
	eintragen('packung', { id: 2, geoeffnet_am: null });
	db.exec(`UPDATE packung SET leer_am = '${AM}' WHERE id = 1`);
	db.exec(`UPDATE packung SET geoeffnet_am = '${AM}' WHERE id = 2`);
	eintragen('packung', { id: 3, bohne_id: 2 });
	db.exec("UPDATE mahlgrad_vorschlag SET zustand = 'abgelehnt'");
	eintragen('mahlgrad_vorschlag', { id: 2 });
	eintragen('mahlgrad_vorschlag', { id: 3, packung_id: 2 });
	eintragen('rezept', { id: 2, getraenk: 'cappuccino' });
	eintragen('rezept', { id: 3, person_id: 2 });
	eintragen('rezept', { id: 4, bohne_id: 2 });
	db.exec("UPDATE bestellung SET zustand = 'shot'");
	eintragen('bestellung', { id: 2 });
	eintragen('shot', { id: 'b', bestellung_id: null });
	eintragen('shot', { id: 'c', bestellung_id: null });
	eintragen('kurve', { shot_id: 'b' });
	eintragen('duell', { id: 2, shot_id: 'b' });
	eintragen('fellow_profil', { getraenk: 'cappuccino', fellow_id: 'f2' });
	eintragen('fellow_profil', { person_id: 2, fellow_id: 'f3' });
	eintragen('zeugnis', { person_id: 2 });
	eintragen('zeugnis', { packung_id: 2 });
	eintragen('steckbrief', { person_id: 2 });
	bild.run(2);

	const ersatz: Zeile[] = [{ nummer: 2 }, { id: 2 }];
	for (const anders of ersatz) {
		for (const befehl of ['INSERT', 'INSERT OR REPLACE']) {
			expect(() => eintragen('rezeptversion', anders, befehl)).toThrow(/gibt es schon/);
		}
	}
	const spalten = db.prepare("SELECT name FROM pragma_table_info('rezeptversion')").pluck().all();
	for (const spalte of spalten.filter((name) => name !== 'abgelehnt_am')) {
		expect(() => db.exec(`UPDATE rezeptversion SET ${String(spalte)} = 7`), String(spalte)).toThrow(
			/nie geändert/
		);
	}
	db.exec(`UPDATE rezeptversion SET abgelehnt_am = '${AM}'`);
	eintragen('rezeptversion', { id: 2, nummer: 2 });
	eintragen('rezeptversion', { id: 3, rezept_id: 2 });
	db.exec('DELETE FROM rezeptversion WHERE id = 2');

	for (const verweis of ['rezept_id', 'vorgaenger_id']) {
		expect(() => eintragen('rezeptversion', { id: 9, nummer: 9, [verweis]: 99 }), verweis).toThrow(
			/FOREIGN KEY/
		);
	}
	const verweise = db
		.prepare<[], { tabelle: string; spalte: string }>(
			`SELECT t.name AS tabelle, s.name AS spalte
			FROM sqlite_schema t JOIN pragma_table_info(t.name) s
			WHERE t.type = 'table' AND t.name <> 'rezeptversion'
				AND s.name LIKE '%\\_id' ESCAPE '\\' AND s.name <> 'fellow_id'`
		)
		.all();
	expect(verweise).toHaveLength(31);
	for (const { tabelle, spalte } of verweise) {
		expect(
			() => db.exec(`UPDATE ${tabelle} SET ${spalte} = 99 WHERE rowid = 1`),
			`${tabelle}.${spalte}`
		).toThrow(/FOREIGN KEY/);
	}
});

test('Giang und Helena sind genau einmal angelegt und behalten ihre Figur beim Neustart', async () => {
	const personen = (db: Database.Database) =>
		db.prepare('SELECT name, kuerzel, figur FROM person ORDER BY kuerzel').all();

	const erster = await starten();
	expect(personen(erster)).toEqual([
		{ name: 'Giang', kuerzel: 'G', figur: null },
		{ name: 'Helena', kuerzel: 'H', figur: null }
	]);
	erster.exec("UPDATE person SET figur = 'keks' WHERE kuerzel = 'G'");
	erster.close();

	expect(personen(await starten())).toEqual([
		{ name: 'Giang', kuerzel: 'G', figur: 'keks' },
		{ name: 'Helena', kuerzel: 'H', figur: null }
	]);
});

test('vor einer Migration entsteht unter Schreibsperre eine Kopie samt WAL', async () => {
	const app = await starten([NOTIZ]);
	expect(kopien()).toEqual([]);
	await starten([NOTIZ]);
	expect(kopien()).toEqual([]);

	app.exec("INSERT INTO notiz VALUES ('noch im WAL')");
	expect(existsSync(`${pfad}-wal`)).toBe(true);

	const andere = merken(new Database(pfad, { timeout: 0 }));
	const staendeBeimSchreiben: unknown[] = [];
	let gesperrt = 0;
	let fertig = false;
	const start = starten([NOTIZ, folgende(2)]).finally(() => (fertig = true));
	while (!fertig) {
		try {
			andere.exec("INSERT INTO notiz VALUES ('dazwischen')");
			staendeBeimSchreiben.push(andere.pragma('user_version', { simple: true }));
		} catch (fehler) {
			expect(fehler).toMatchObject({ code: 'SQLITE_BUSY' });
			gesperrt++;
		}
		await new Promise(setImmediate);
	}
	await start;

	expect(gesperrt).toBeGreaterThan(0);
	expect(staendeBeimSchreiben.every((stand) => stand === 2)).toBe(true);
	expect(kopien()).toEqual([
		expect.stringMatching(/^vor-migration-1-\d{4}-\d\d-\d\dT[\d-]+Z\.sqlite$/)
	]);
	expect(inhalt(kopieLesen(kopien()[0]))).toEqual({
		stand: 1,
		tabellen: ['notiz'],
		notizen: ['alt', 'noch im WAL']
	});
});

test('von sechs Ständen bleiben die fünf jüngsten Kopien, je Stand nur die letzte', async () => {
	const migrationen = [NOTIZ];
	const nachbar = join(ordner, 'nachbar.sqlite');
	await starten([NOTIZ], nachbar);
	await starten([NOTIZ, folgende(2)], nachbar);
	const kopienDesNachbarn = kopien(nachbar);
	expect(kopienDesNachbarn).toHaveLength(1);

	await starten(migrationen);
	for (let nummer = 2; nummer <= 7; nummer++) {
		migrationen.push(folgende(nummer));
		await starten(migrationen);
		if (nummer === 2) {
			writeFileSync(join(ordner, 'kopien', basename(pfad), 'vor-migration-notiz.sqlite'), '');
		}
	}
	const staende = () => kopien().map((name) => name.split('-')[2]);
	expect(staende()).toEqual(['2', '3', '4', '5', '6', 'notiz.sqlite']);

	const kaputt = [...migrationen, folgende(8, 'KAPUTT')];
	await expect(starten(kaputt)).rejects.toThrow('0008-t8.sql');
	merken(new Database(pfad)).exec("INSERT INTO notiz VALUES ('zwischen den Versuchen')");
	await expect(starten(kaputt)).rejects.toThrow('0008-t8.sql');

	expect(staende()).toEqual(['3', '4', '5', '6', '7', 'notiz.sqlite']);
	const letzteKopie = kopien().find((name) => name.startsWith('vor-migration-7-'));
	expect(inhalt(kopieLesen(letzteKopie)).notizen).toEqual(['alt', 'zwischen den Versuchen']);
	expect(kopien(nachbar)).toEqual(kopienDesNachbarn);
});

test('scheitert eine Migration, bleibt alles wie vor dem Start und der Fehler nennt die Datei', async () => {
	const db = await starten([NOTIZ]);
	const vorher = inhalt(db);
	const aendern = folgende(2, "CREATE TABLE neu (id INTEGER); UPDATE notiz SET text = 'neu'");

	await expect(starten([NOTIZ, aendern, folgende(3, 'KAPUTT')])).rejects.toThrow('0003-t3.sql');
	expect(inhalt(db)).toEqual(vorher);

	const verwaist = folgende(
		2,
		`CREATE TABLE eltern (id INTEGER PRIMARY KEY);
		CREATE TABLE kind (eltern_id INTEGER REFERENCES eltern (id));
		INSERT INTO kind VALUES (99)`
	);
	await expect(starten([NOTIZ, verwaist, folgende(3)])).rejects.toThrow('0002-t2.sql');
	expect(inhalt(db)).toEqual(vorher);
});

test('eine neuere Datenbank, als die App kennt, verhindert den Start', async () => {
	const db = await starten([NOTIZ, folgende(2), folgende(3)]);
	const vorher = inhalt(db);

	await expect(starten([NOTIZ, folgende(2)])).rejects.toThrow(/Stand 3\b.*Stand 2\b/);

	expect(inhalt(db)).toEqual(vorher);
	expect(kopien()).toEqual([]);
});

test('doppelte Nummern und Lücken werden mit Dateinamen abgelehnt', async () => {
	const doppelt = { ...folgende(2), datei: '0002-zwilling.sql' };
	await expect(starten([NOTIZ, folgende(2), doppelt])).rejects.toThrow(
		/0002-t2\.sql.*0002-zwilling\.sql/
	);
	await expect(starten([NOTIZ, folgende(3)])).rejects.toThrow(/0001-notiz\.sql.*0003-t3\.sql/);
	await expect(starten([folgende(2)])).rejects.toThrow('0002-t2.sql');
	await expect(starten()).resolves.toBeDefined();
});
