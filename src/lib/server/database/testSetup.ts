import { STUNDE } from '#lib/dauer.ts';
import type Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vite-plus/test';
import { database, startDatabase } from './index';
import { repoMigrations } from './migrations';
import { openDatabase } from './open';

export const closeDatabase = () => void database().close();
export const contentAsBase64 = () => database().serialize().toString('base64');
export const setReadOnly = (on: boolean) =>
	void database().pragma(`query_only = ${on ? 'ON' : 'OFF'}`);

export const upToVersion = (version: number) =>
	repoMigrations.filter(({ file }) => parseInt(file) <= version);

export type Row = Record<string, string | number | null>;

export const AT = '2026-12-24T08:12:00.000Z';
const VALUES = { dosis: 18, verhaeltnis: 2, temperatur: 93.5, druckverlauf: '{}' };

export const VALID_ROWS: Record<string, Row> = {
	person: { id: 3, name: 'Gast', kuerzel: 'X', figur: 'tasse' },
	bohne: {
		id: 1,
		name: 'Sidamo',
		roestgrad: 'hell',
		entkoffeiniert: 0,
		geschmackswoerter: '[]',
		pastellfarbe: 'rosa',
		quelle: 'app',
		angelegt_am: AT
	},
	bohne_land: { bohne_id: 1, land: 'ET' },
	startvorschlag: { bohne_id: 1, art: 'milch', ...VALUES, begruendung: 'hell', angelegt_am: AT },
	packung: { id: 1, bohne_id: 1, angelegt_am: AT, geoeffnet_am: AT },
	rezept: {
		id: 1,
		person_id: 1,
		bohne_id: 1,
		getraenk: 'espresso',
		herkunft: 'app',
		angelegt_am: AT
	},
	rezeptversion: {
		id: 1,
		rezept_id: 1,
		nummer: 1,
		...VALUES,
		mahlgrad_abstand: 0.5,
		herkunft: 'start',
		angelegt_am: AT
	},
	bestellung: {
		id: 1,
		person_id: 1,
		rezeptversion_id: 1,
		packung_id: 1,
		angetippt_am: AT,
		zustand: 'aktiv'
	},
	shot: {
		id: 'a',
		rezeptversion_id: 1,
		packung_id: 1,
		bestellung_id: 1,
		zeitpunkt: AT,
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
		geaendert_am: AT
	},
	mahlgrad_vorschlag: {
		id: 1,
		packung_id: 1,
		striche: -0.5,
		herkunft: 'app',
		begruendung: 'zu schnell',
		zustand: 'offen',
		angelegt_am: AT
	},
	beste_wechsel: { id: 1, rezeptversion_id: 1, grund: 'start', gewechselt_am: AT },
	uebliche_laufzeit: { id: 1, shot_id: 'a', grund: 'erster', gesetzt_am: AT },
	fellow_profil: { person_id: 1, getraenk: 'espresso', fellow_id: 'f1', angetippt_am: AT },
	zeugnis: {
		person_id: 1,
		packung_id: 1,
		spaeter_gesagt: 0,
		wird_gefragt: 1,
		quelle: 'app',
		geaendert_am: AT
	},
	steckbrief: {
		person_id: 1,
		ueberschrift: 'Fruchtig',
		text: 'Mag es hell',
		zahl_der_bohnen: 1,
		geschrieben_am: AT
	}
};

export function insertInto(db: Database.Database) {
	return (table: string, overrides: Row = {}, command = 'INSERT') => {
		const row = { ...VALID_ROWS[table], ...overrides };
		const columns = Object.keys(row);
		const names = columns.join(', ');
		const placeholders = columns.map((column) => `@${column}`).join(', ');
		return db.prepare(`${command} INTO ${table} (${names}) VALUES (${placeholders})`).run(row);
	};
}

const PRESSURE = JSON.stringify({
	vorbruehen: null,
	stufen: [{ druck: 9, dauer: 25 }],
	abfall: null
});
const PERSONS = { G: 1, H: 2 };

interface LegacyRecipe {
	id: number;
	initial: keyof typeof PERSONS;
	drink: string;
	beanId?: number;
}

export function legacyData(db: Database.Database, now: Date) {
	const insert = insertInto(db);
	const hoursAgo = (hours: number) => new Date(now.getTime() - hours * STUNDE).toISOString();

	const bean = (id: number) => {
		insert('bohne', { id, name: `Bohne ${id}`, roestgrad: 'mittel' });
		insert('packung', {
			id,
			bohne_id: id,
			geoeffnet_am: hoursAgo(240),
			eingemahlen_am: hoursAgo(239),
			eingemahlen_grund: 'passt-so'
		});
		insert('mahlgrad_aenderung', { id, packung_id: id, geaendert_am: hoursAgo(240) });
	};
	const recipeVersion = (id: number, overrides: Row = {}) => {
		const number = id % 10;
		insert('rezeptversion', {
			id,
			rezept_id: Math.floor(id / 10),
			nummer: number,
			vorgaenger_id: number === 1 ? null : id - 1,
			druckverlauf: PRESSURE,
			mahlgrad_abstand: 0,
			herkunft: 'tipp',
			angelegt_am: hoursAgo(230),
			...overrides
		});
	};
	const recipe = ({ id, initial, drink, beanId = 1 }: LegacyRecipe) => {
		const provenance = 'tabelle';
		insert('rezept', {
			id,
			person_id: PERSONS[initial],
			bohne_id: beanId,
			getraenk: drink,
			herkunft: provenance,
			angelegt_am: hoursAgo(230)
		});
		recipeVersion(id * 10 + 1, { herkunft: provenance });
		insert('beste_wechsel', { id, rezeptversion_id: id * 10 + 1, gewechselt_am: hoursAgo(230) });
	};
	const shot = (id: string, recipeVersionId: number, hours: number, overrides: Row = {}) => {
		insert('shot', {
			id,
			rezeptversion_id: recipeVersionId,
			bestellung_id: null,
			zeitpunkt: hoursAgo(hours),
			mahlgrad: 20,
			ertrag: 36,
			laufzeit: 12,
			...overrides
		});
	};
	const order = (id: number, recipeVersionId: number, hours: number, state: string) => {
		insert('bestellung', {
			id,
			rezeptversion_id: recipeVersionId,
			angetippt_am: hoursAgo(hours),
			zustand: state
		});
	};
	const profile = (
		initial: keyof typeof PERSONS,
		drink: string,
		recipeVersionId: number | null,
		hours = 20
	) => {
		insert('fellow_profil', {
			person_id: PERSONS[initial],
			getraenk: drink,
			fellow_id: `${initial}-${drink}`,
			rezeptversion_id: recipeVersionId,
			angetippt_am: hoursAgo(hours)
		});
	};
	return { insert, hoursAgo, bean, recipeVersion, recipe, shot, order, profile };
}

export function insertFourDrinks(legacy: ReturnType<typeof legacyData>): void {
	const { insert, hoursAgo } = legacy;
	legacy.bean(1);
	legacy.bean(2);
	for (const [index, drink] of ['flat-white', 'cappuccino', 'latte', 'espresso'].entries()) {
		legacy.recipe({ id: index + 1, initial: 'G', drink });
	}
	for (const [index, drink] of ['cappuccino', 'latte', 'espresso'].entries()) {
		legacy.recipe({ id: index + 5, initial: 'H', drink });
	}
	legacy.recipe({ id: 8, initial: 'G', drink: 'flat-white', beanId: 2 });
	legacy.recipe({ id: 9, initial: 'G', drink: 'latte', beanId: 2 });
	legacy.recipeVersion(12, { temperatur: 91.5, angelegt_am: hoursAgo(100) });
	legacy.recipeVersion(22, {
		herkunft: 'von-hand',
		dosis: 18.5,
		mahlgrad_abstand: -0.5,
		angelegt_am: hoursAgo(160)
	});
	legacy.recipeVersion(52, { temperatur: 91.5, angelegt_am: hoursAgo(98) });

	legacy.shot('fw-1', 11, 200);
	legacy.shot('ca-1', 21, 190);
	legacy.shot('es-1', 41, 170);
	legacy.shot('ca-2', 22, 150, { mahlgrad: 19.5, laufzeit: 13 });
	legacy.shot('h-ca-1', 51, 100);
	legacy.shot('h-ca-2', 52, 95);
	legacy.shot('h-la-1', 61, 90);
	legacy.shot('h-es-1', 71, 80);
	legacy.shot('fw-2', 12, 30, { mahlgrad: 19.5, staerke: -1 });
	legacy.shot('ca-3', 22, 2, { mahlgrad: 19, staerke: -1, verunglueckt: 1 });
	legacy.shot('la-1', 31, 1, { kein_shot: 1 });
	insert('mahlgrad_aenderung', {
		id: 3,
		packung_id: 1,
		von: 20,
		auf: 19.5,
		grund: 'vorschlag',
		geaendert_am: hoursAgo(60)
	});
	for (const [index, shot_id] of ['fw-1', 'ca-1', 'ca-2'].entries()) {
		insert('uebliche_laufzeit', { id: index + 1, shot_id });
	}
	for (const shot_id of ['fw-2', 'ca-2', 'la-1'])
		insert('kurve', { shot_id, punkte: '[[0,0],[1000,30]]' });
	const comparable = { zaehlt_grund: 'vergleich-passt' };
	insert('duell', { ...comparable, id: 1, shot_id: 'fw-2', vergleichs_shot_id: 'fw-1' });
	insert('duell', {
		...comparable,
		id: 2,
		shot_id: 'ca-2',
		vergleichs_shot_id: 'ca-1',
		urteil: 'besser',
		folge: 'neue-beste',
		beantwortet_am: hoursAgo(149)
	});
	insert('duell', {
		...comparable,
		id: 3,
		shot_id: 'h-ca-2',
		vergleichs_shot_id: 'h-ca-1',
		urteil: 'schlechter',
		folge: 'beste-bleibt',
		beantwortet_am: hoursAgo(94)
	});
	insert('beste_wechsel', {
		id: 20,
		rezeptversion_id: 22,
		grund: 'duell',
		shot_id: 'ca-2',
		duell_id: 2,
		gewechselt_am: hoursAgo(149)
	});
}

export async function startMigrated(
	now: Date,
	fill: (legacy: ReturnType<typeof legacyData>) => void
): Promise<void> {
	const folder = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	onTestFinished(() => rmSync(folder, { recursive: true }));
	const path = join(folder, 'bohnzo.sqlite');
	const old = await openDatabase(path, upToVersion(3));
	fill(legacyData(old, now));
	old.close();
	await startDatabase(path);
}

export const startWithFourDrinks = (now: Date) => startMigrated(now, insertFourDrinks);
