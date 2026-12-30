import Database from 'better-sqlite3';
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { TABELLEN_JE_MODUL } from '../../../../lint/tabellen';
import type { Migration } from './migrations';
import { openDatabase } from './open';
import {
	AT,
	insertFourDrinks,
	insertInto,
	legacyData,
	upToVersion,
	VALID_ROWS,
	type Row
} from './testSetup';

let folder: string;
let path: string;
const opened: Database.Database[] = [];

beforeEach(() => {
	folder = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	path = join(folder, 'bohnzo.sqlite');
});

afterEach(() => {
	for (const db of opened.splice(0)) db.close();
	rmSync(folder, { recursive: true });
});

function remember(db: Database.Database) {
	opened.push(db);
	return db;
}

async function start(migrations?: Migration[], file = path) {
	return remember(await openDatabase(file, migrations));
}

function tables(db: Database.Database) {
	return db
		.prepare(
			"SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT GLOB 'sqlite_*' ORDER BY name"
		)
		.pluck()
		.all();
}

test('an empty file gets exactly the tables from lint/tabellen.ts and the highest version in the repo', async () => {
	const db = await start();

	expect(Object.values(TABELLEN_JE_MODUL).flat().sort()).toEqual(tables(db));
	const numbers = readdirSync(join(import.meta.dirname, 'migrations')).map((file) =>
		Number(file.slice(0, 4))
	);
	expect(db.pragma('user_version', { simple: true })).toBe(Math.max(...numbers));
});

const NOTE: Migration = {
	file: '0001-notiz.sql',
	sql: "CREATE TABLE notiz (text TEXT); INSERT INTO notiz VALUES ('alt')"
};

function following(number: number, sql = `CREATE TABLE t${number} (id INTEGER)`): Migration {
	return { file: `000${number}-t${number}.sql`, sql };
}

function backups(file = path) {
	const backupFolder = join(folder, 'kopien', basename(file));
	return existsSync(backupFolder) ? readdirSync(backupFolder).sort() : [];
}

function readBackup(name: string | undefined) {
	return remember(new Database(join(folder, 'kopien', basename(path), String(name))));
}

function content(db: Database.Database) {
	return {
		version: db.pragma('user_version', { simple: true }),
		tables: tables(db),
		notes: db.prepare('SELECT text FROM notiz').pluck().all()
	};
}

test('migration 2 keeps every row and rule, only ids never come back afterwards', async () => {
	const old = await start(upToVersion(1));
	const insert = insertInto(old);
	for (const table of Object.keys(VALID_ROWS)) {
		insert(table, table === 'fellow_profil' ? { rezeptversion_id: 1 } : {});
	}
	old.exec(`INSERT INTO bohne_bild VALUES (1, x'00', 'image/webp', '${AT}')`);
	insert('rezeptversion', { id: 7, nummer: 2, vorgaenger_id: 1, begruendung: 'Mutig' });
	const before = { rows: allRows(old), rules: allRules(old) };
	expect(Object.values(before.rows).every((rows) => rows.length > 0)).toBe(true);
	old.close();

	const migrated = await start(upToVersion(2));
	expect(allRows(migrated)).toEqual(before.rows);
	const deleteRules = before.rules.fellow_profil?.foreignKeys.map((one) =>
		one.from === 'rezeptversion_id' ? { ...one, on_delete: 'SET NULL' } : one
	);
	expect(allRules(migrated)).toEqual({
		...before.rules,
		fellow_profil: { ...before.rules.fellow_profil, foreignKeys: deleteRules }
	});

	migrated.exec('DELETE FROM rezeptversion WHERE id = 7');
	const { lastInsertRowid } = migrated
		.prepare(
			`INSERT INTO rezeptversion SELECT NULL, rezept_id, 3, id, dosis, verhaeltnis, temperatur,
				druckverlauf, mahlgrad_abstand, herkunft, begruendung, erwartete_laufzeit, angelegt_am, NULL
			FROM rezeptversion WHERE id = 1`
		)
		.run();
	expect(lastInsertRowid).toBe(8);
});

test('migration 3 leaves every review as it is and does not know the source of old rebuy verdicts', async () => {
	const old = await start(upToVersion(2));
	const insert = insertInto(old);
	const position = { schokoladig_fruchtig: 0.3, mild_kraeftig: 0.7 };
	for (const table of ['bohne', 'packung']) insert(table);
	insert('packung', { id: 2, leer_am: AT });
	insert('zeugnis', { ...position, kaufurteil: 'gern-mal', quelle: 'claude' });
	insert('zeugnis', { person_id: 2, kaufurteil: 'immer-wieder', wird_gefragt: 0 });
	insert('zeugnis', { packung_id: 2, ...position, spaeter_gesagt: 1 });
	const reviews = (db: Database.Database) => db.prepare('SELECT * FROM zeugnis').all();
	const before = reviews(old).map((row) => ({ ...Object(row), kaufurteil_quelle: null }));
	expect(before).toHaveLength(3);
	old.close();

	expect(reviews(await start())).toEqual(before);
});

const NOW = new Date('2026-12-27T08:00:00.000Z');

test('migration 4 keeps every shot, duel, curve and recipe version unchanged', async () => {
	const old = await start(upToVersion(3));
	insertFourDrinks(legacyData(old, NOW));
	const preserved = (db: Database.Database) => {
		const { shot, rezept, ...rest } = allRows(db);
		const { rezeptversion, duell, kurve, beste_wechsel, uebliche_laufzeit } = rest;
		return {
			rezeptversion,
			duell,
			kurve,
			beste_wechsel,
			uebliche_laufzeit,
			shot: shot?.map((row) => ({
				...Object(row),
				gezogen_als: undefined
			})),
			rezept: rezept?.map((row) => ({
				...Object(row),
				getraenk: undefined
			}))
		};
	};
	const before = preserved(old);
	expect(Object.values(before).every((rows) => (rows?.length ?? 0) > 1)).toBe(true);
	old.close();

	const migrated = await start();
	expect(migrated.pragma('table_info(shot)')).toContainEqual(
		expect.objectContaining({ name: 'gezogen_als', notnull: 0 })
	);
	expect(preserved(migrated)).toEqual(before);
});

async function migratedFrom(fill: (legacy: ReturnType<typeof legacyData>) => void) {
	const old = await start(upToVersion(3));
	fill(legacyData(old, NOW));
	old.close();
	return start(upToVersion(4));
}

function column(db: Database.Database, table: string, expression: string) {
	const rows = db.prepare(`SELECT ${expression} FROM ${table} ORDER BY ${table}.rowid`);
	return rows.pluck().all();
}

test('without a shot, the recipe with the latest recipe version that is not a suggestion is adopted, otherwise the first one', async () => {
	const migrated = await migratedFrom(({ bean, recipe, recipeVersion, hoursAgo }) => {
		for (const id of [1, 2]) bean(id);
		recipe({ id: 3, initial: 'G', drink: 'flat-white' });
		recipe({ id: 4, initial: 'G', drink: 'cappuccino' });
		recipe({ id: 5, initial: 'G', drink: 'latte' });
		for (const id of [32, 42]) recipeVersion(id, { herkunft: 'tipp', angelegt_am: hoursAgo(50) });
		for (const [index, provenance] of ['entdecker', 'entdecker-claude', 'tipp-claude'].entries()) {
			recipeVersion(43 + index, { herkunft: provenance, angelegt_am: hoursAgo(10) });
		}
		recipeVersion(52, { herkunft: 'von-hand', angelegt_am: hoursAgo(40) });
		recipe({ id: 6, initial: 'G', drink: 'latte', beanId: 2 });
		recipe({ id: 7, initial: 'G', drink: 'flat-white', beanId: 2 });
	});
	expect(column(migrated, 'rezept', "id || ' ' || getraenk")).toEqual([
		'3 flat-white',
		'4 cappuccino',
		'5 milchgetraenk',
		'6 milchgetraenk',
		'7 flat-white'
	]);
});

test.each([
	['an empty database', [], []],
	['a database with only espresso', ['espresso'], ['espresso']],
	['exactly one milk recipe', ['cappuccino'], ['milchgetraenk']]
])(
	'migration 4 runs over %s, and a second start changes nothing',
	async (_, drinksBefore, drinksAfter) => {
		const migrated = await migratedFrom(({ bean, recipe, shot, profile }) => {
			for (const drink of drinksBefore) {
				bean(1);
				recipe({ id: 1, initial: 'G', drink });
				shot('a', 11, 3);
				profile('G', drink, 11);
			}
		});
		expect(column(migrated, 'rezept', 'getraenk')).toEqual(drinksAfter);
		expect(column(migrated, 'fellow_profil', 'getraenk')).toEqual(drinksAfter);
		const before = allRows(migrated);
		migrated.close();

		const again = await start(upToVersion(4));
		expect(allRows(again)).toEqual(before);
		expect(again.pragma('user_version', { simple: true })).toBe(4);
	}
);

test('orders of dropped recipes expire, and only suggestions from their shots are done', async () => {
	const migrated = await migratedFrom(({ bean, recipe, shot, order, insert }) => {
		for (const id of [1, 2, 3]) bean(id);
		recipe({ id: 1, initial: 'G', drink: 'flat-white' });
		recipe({ id: 2, initial: 'G', drink: 'latte' });
		shot('weg', 11, 5);
		shot('bleibt', 21, 4);
		for (const [id, state] of ['aktiv', 'nachtragen', 'shot', 'gab-keinen'].entries()) {
			order(id + 1, 11, 9, state);
		}
		order(5, 21, 9, 'nachtragen');
		insert('mahlgrad_vorschlag', { id: 1, shot_id: 'weg' });
		insert('mahlgrad_vorschlag', { id: 2, packung_id: 2, shot_id: 'bleibt' });
		insert('mahlgrad_vorschlag', { id: 3, packung_id: 3, herkunft: 'claude' });
		insert('mahlgrad_vorschlag', { id: 4, shot_id: 'weg', zustand: 'abgelehnt' });
	});
	expect(column(migrated, 'bestellung', 'zustand')).toEqual([
		'verfallen',
		'verfallen',
		'shot',
		'gab-keinen',
		'nachtragen'
	]);
	expect(column(migrated, 'mahlgrad_vorschlag', 'zustand')).toEqual([
		'erledigt',
		'offen',
		'offen',
		'abgelehnt'
	]);
});

test.each([
	['the one of the latest milk shot across all beans', 'latte', 31, 'latte', 'Latte', 31],
	['otherwise the one tapped last', 'cappuccino', 21, 'flat-white', 'Flat White', null]
])('one milk profile per person remains with its old title, %s', async (...entry) => {
	const [, second, secondVersion, remaining, title, recipeVersionId] = entry;
	const migrated = await migratedFrom(({ bean, recipe, shot, profile }) => {
		for (const id of [1, 2]) bean(id);
		recipe({ id: 1, initial: 'G', drink: 'flat-white' });
		recipe({ id: 2, initial: 'G', drink: 'cappuccino' });
		recipe({ id: 3, initial: 'G', drink: 'latte', beanId: 2 });
		recipe({ id: 4, initial: 'G', drink: 'espresso' });
		recipe({ id: 5, initial: 'H', drink: 'latte' });
		shot('a', 11, 9);
		shot('b', 21, 8);
		shot('c', 31, 7);
		shot('d', 41, 6);
		shot('e', 11, 5, { kein_shot: 1 });
		profile('G', 'espresso', 41, 1);
		profile('G', 'flat-white', 11, 2);
		profile('G', second, secondVersion, 3);
		profile('H', 'cappuccino', null, 5);
		profile('H', 'latte', 51, 4);
	});
	const columns = 'fellow_id, getraenk, titel, rezeptversion_id';
	expect(
		migrated.prepare(`SELECT ${columns} FROM fellow_profil ORDER BY angetippt_am DESC`).raw().all()
	).toEqual([
		['G-espresso', 'espresso', 'G Espresso', 41],
		[`G-${remaining}`, 'milchgetraenk', `G ${title}`, recipeVersionId],
		['H-latte', 'milchgetraenk', 'H Latte', 51]
	]);
});

function allRows(db: Database.Database) {
	return Object.fromEntries(
		tables(db).map((table): [string, unknown[]] => [
			String(table),
			db.prepare(`SELECT * FROM ${String(table)}`).all()
		])
	);
}

function allRules(db: Database.Database) {
	const read = (sql: string, table: unknown) =>
		db.prepare<unknown[], Record<string, unknown>>(sql).all(table);
	return Object.fromEntries(
		tables(db).map((table) => [
			String(table),
			{
				columns: read('SELECT * FROM pragma_table_info(?)', table),
				foreignKeys: read('SELECT * FROM pragma_foreign_key_list(?)', table),
				unique: read(
					`SELECT i."unique", i.origin, i.partial, s.name
					FROM pragma_index_list(?) i JOIN pragma_index_info(i.name) s ORDER BY i.name, s.seqno`,
					table
				),
				indexesAndTriggers: read(
					"SELECT sql FROM sqlite_schema WHERE sql IS NOT NULL AND type <> 'table' AND tbl_name = ? ORDER BY name",
					table
				)
			}
		])
	);
}

test('migration 5 takes the figure from every person, even one that still exists, and leaves names and initials', async () => {
	const old = await start(upToVersion(4));
	old.exec("UPDATE person SET figur = 'keks' WHERE kuerzel = 'G'");
	old.exec("UPDATE person SET figur = 'bohne' WHERE kuerzel = 'H'");
	old.close();

	const persons = (await start())
		.prepare('SELECT name, kuerzel, figur FROM person ORDER BY kuerzel')
		.all();
	expect(persons).toEqual([
		{ name: 'Giang', kuerzel: 'G', figur: null },
		{ name: 'Helena', kuerzel: 'H', figur: null }
	]);
});

test('a database at version 5 reopens without a migration and keeps every row', async () => {
	const old = await start(upToVersion(5));
	const insert = insertInto(old);
	for (const table of Object.keys(VALID_ROWS)) insert(table);
	old.exec(`INSERT INTO bohne_bild VALUES (1, x'00', 'image/webp', '${AT}')`);
	const before = allRows(old);
	expect(Object.values(before).every((rows) => rows.length > 0)).toBe(true);
	old.close();

	const reopened = await start(upToVersion(5));
	expect(reopened.pragma('user_version', { simple: true })).toBe(5);
	expect(allRows(reopened)).toEqual(before);
	expect(backups()).toEqual([]);
});

test('every rule of the tables rejects the forbidden entry and allows its neighbor', async () => {
	const db = await start();
	const insert = insertInto(db);
	const image = db.prepare(`INSERT INTO bohne_bild VALUES (?, x'00', 'image/webp', '${AT}')`);

	for (const table of Object.keys(VALID_ROWS)) insert(table);
	image.run(1);

	const duplicate: [string, Row][] = [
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
	for (const [table, overrides] of duplicate) {
		expect(() => insert(table, overrides), table).toThrow(/UNIQUE/);
	}
	expect(() => image.run(1)).toThrow(/UNIQUE/);

	insert('person', { id: 4, kuerzel: 'Y', figur: null });
	insert('bohne', { id: 2 });
	insert('bohne_land', { land: 'KE' });
	insert('bohne_land', { bohne_id: 2 });
	insert('startvorschlag', { art: 'espresso' });
	insert('startvorschlag', { bohne_id: 2 });
	insert('packung', { id: 2, geoeffnet_am: null });
	db.exec(`UPDATE packung SET leer_am = '${AT}' WHERE id = 1`);
	db.exec(`UPDATE packung SET geoeffnet_am = '${AT}' WHERE id = 2`);
	insert('packung', { id: 3, bohne_id: 2 });
	db.exec("UPDATE mahlgrad_vorschlag SET zustand = 'abgelehnt'");
	insert('mahlgrad_vorschlag', { id: 2 });
	insert('mahlgrad_vorschlag', { id: 3, packung_id: 2 });
	insert('rezept', { id: 2, getraenk: 'milchgetraenk' });
	insert('rezept', { id: 3, person_id: 2 });
	insert('rezept', { id: 4, bohne_id: 2 });
	db.exec("UPDATE bestellung SET zustand = 'shot'");
	insert('bestellung', { id: 2 });
	insert('shot', { id: 'b', bestellung_id: null });
	insert('shot', { id: 'c', bestellung_id: null });
	insert('kurve', { shot_id: 'b' });
	insert('duell', { id: 2, shot_id: 'b' });
	insert('fellow_profil', { getraenk: 'milchgetraenk', fellow_id: 'f2' });
	insert('fellow_profil', { person_id: 2, fellow_id: 'f3' });
	insert('zeugnis', { person_id: 2 });
	insert('zeugnis', { packung_id: 2 });
	insert('steckbrief', { person_id: 2 });
	image.run(2);

	const replacements: Row[] = [{ nummer: 2 }, { id: 2 }];
	for (const overrides of replacements) {
		for (const command of ['INSERT', 'INSERT OR REPLACE']) {
			expect(() => insert('rezeptversion', overrides, command)).toThrow(/gibt es schon/);
		}
	}
	const columns = db.prepare("SELECT name FROM pragma_table_info('rezeptversion')").pluck().all();
	for (const column of columns.filter((name) => name !== 'abgelehnt_am')) {
		expect(() => db.exec(`UPDATE rezeptversion SET ${String(column)} = 7`), String(column)).toThrow(
			/nie geändert/
		);
	}
	db.exec(`UPDATE rezeptversion SET abgelehnt_am = '${AT}'`);
	insert('rezeptversion', { id: 2, nummer: 2 });
	insert('rezeptversion', { id: 3, rezept_id: 2 });
	db.exec('DELETE FROM rezeptversion WHERE id = 2');

	for (const reference of ['rezept_id', 'vorgaenger_id']) {
		expect(() => insert('rezeptversion', { id: 9, nummer: 9, [reference]: 99 }), reference).toThrow(
			/FOREIGN KEY/
		);
	}
	const references = db
		.prepare<[], { tableName: string; columnName: string }>(
			`SELECT t.name AS tableName, s.name AS columnName
			FROM sqlite_schema t JOIN pragma_table_info(t.name) s
			WHERE t.type = 'table' AND t.name <> 'rezeptversion'
				AND s.name LIKE '%\\_id' ESCAPE '\\' AND s.name <> 'fellow_id'`
		)
		.all();
	expect(references).toHaveLength(31);
	for (const { tableName, columnName } of references) {
		expect(
			() => db.exec(`UPDATE ${tableName} SET ${columnName} = 99 WHERE rowid = 1`),
			`${tableName}.${columnName}`
		).toThrow(/FOREIGN KEY/);
	}
});

test('Giang and Helena are created exactly once and keep their figure on restart', async () => {
	const persons = (db: Database.Database) =>
		db.prepare('SELECT name, kuerzel, figur FROM person ORDER BY kuerzel').all();

	const first = await start();
	expect(persons(first)).toEqual([
		{ name: 'Giang', kuerzel: 'G', figur: null },
		{ name: 'Helena', kuerzel: 'H', figur: null }
	]);
	first.exec("UPDATE person SET figur = 'tasse' WHERE kuerzel = 'G'");
	first.close();

	expect(persons(await start())).toEqual([
		{ name: 'Giang', kuerzel: 'G', figur: 'tasse' },
		{ name: 'Helena', kuerzel: 'H', figur: null }
	]);
});

test('before a migration a backup including the WAL is created under a write lock', async () => {
	const app = await start([NOTE]);
	expect(backups()).toEqual([]);
	await start([NOTE]);
	expect(backups()).toEqual([]);

	app.exec("INSERT INTO notiz VALUES ('noch im WAL')");
	expect(existsSync(`${path}-wal`)).toBe(true);

	const other = remember(new Database(path, { timeout: 0 }));
	const versionsWhenWriting: unknown[] = [];
	let locked = 0;
	let done = false;
	const starting = start([NOTE, following(2)]).finally(() => (done = true));
	while (!done) {
		try {
			other.exec("INSERT INTO notiz VALUES ('dazwischen')");
			versionsWhenWriting.push(other.pragma('user_version', { simple: true }));
		} catch (error) {
			expect(error).toMatchObject({ code: 'SQLITE_BUSY' });
			locked++;
		}
		await new Promise(setImmediate);
	}
	await starting;

	expect(locked).toBeGreaterThan(0);
	expect(versionsWhenWriting.every((version) => version === 2)).toBe(true);
	expect(backups()).toEqual([
		expect.stringMatching(/^vor-migration-1-\d{4}-\d\d-\d\dT[\d-]+Z\.sqlite$/)
	]);
	expect(content(readBackup(backups()[0]))).toEqual({
		version: 1,
		tables: ['notiz'],
		notes: ['alt', 'noch im WAL']
	});
});

test('of six versions the five latest backups remain, only the last one per version', async () => {
	const migrations = [NOTE];
	const neighbor = join(folder, 'nachbar.sqlite');
	await start([NOTE], neighbor);
	await start([NOTE, following(2)], neighbor);
	const backupsOfNeighbor = backups(neighbor);
	expect(backupsOfNeighbor).toHaveLength(1);

	await start(migrations);
	for (let number = 2; number <= 7; number++) {
		migrations.push(following(number));
		await start(migrations);
		if (number === 2) {
			writeFileSync(join(folder, 'kopien', basename(path), 'vor-migration-notiz.sqlite'), '');
		}
	}
	const versions = () => backups().map((name) => name.split('-')[2]);
	expect(versions()).toEqual(['2', '3', '4', '5', '6', 'notiz.sqlite']);

	const broken = [...migrations, following(8, 'KAPUTT')];
	await expect(start(broken)).rejects.toThrow('0008-t8.sql');
	remember(new Database(path)).exec("INSERT INTO notiz VALUES ('zwischen den Versuchen')");
	await expect(start(broken)).rejects.toThrow('0008-t8.sql');

	expect(versions()).toEqual(['3', '4', '5', '6', '7', 'notiz.sqlite']);
	const lastBackup = backups().find((name) => name.startsWith('vor-migration-7-'));
	expect(content(readBackup(lastBackup)).notes).toEqual(['alt', 'zwischen den Versuchen']);
	expect(backups(neighbor)).toEqual(backupsOfNeighbor);
});

test('if a migration fails, everything stays as before the start and the error names the file', async () => {
	const db = await start([NOTE]);
	const before = content(db);
	const change = following(2, "CREATE TABLE neu (id INTEGER); UPDATE notiz SET text = 'neu'");

	await expect(start([NOTE, change, following(3, 'KAPUTT')])).rejects.toThrow('0003-t3.sql');
	expect(content(db)).toEqual(before);

	const orphaned = following(
		2,
		`CREATE TABLE eltern (id INTEGER PRIMARY KEY);
		CREATE TABLE kind (eltern_id INTEGER REFERENCES eltern (id));
		INSERT INTO kind VALUES (99)`
	);
	await expect(start([NOTE, orphaned, following(3)])).rejects.toThrow('0002-t2.sql');
	expect(content(db)).toEqual(before);
});

test('a database newer than the app knows prevents the start', async () => {
	const db = await start([NOTE, following(2), following(3)]);
	const before = content(db);

	await expect(start([NOTE, following(2)])).rejects.toThrow(/version 3\b.*version 2\b/);

	expect(content(db)).toEqual(before);
	expect(backups()).toEqual([]);
});

test('duplicate numbers and gaps are rejected with file names', async () => {
	const duplicate = { ...following(2), file: '0002-zwilling.sql' };
	await expect(start([NOTE, following(2), duplicate])).rejects.toThrow(
		/0002-t2\.sql.*0002-zwilling\.sql/
	);
	await expect(start([NOTE, following(3)])).rejects.toThrow(/0001-notiz\.sql.*0003-t3\.sql/);
	await expect(start([following(2)])).rejects.toThrow('0002-t2.sql');
	await expect(start()).resolves.toBeDefined();
});
