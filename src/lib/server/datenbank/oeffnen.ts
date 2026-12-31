import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { kopieAnlegen } from './kopie';
import {
	migrationenImRepo,
	migrationenOrdnen,
	type Migration,
	type NummerierteMigration
} from './migrationen';

export async function datenbankOeffnen(
	pfad: string,
	migrationen: Migration[] = migrationenImRepo
): Promise<Database.Database> {
	const geordnet = migrationenOrdnen(migrationen);
	mkdirSync(dirname(pfad), { recursive: true });
	const db = new Database(pfad);
	try {
		db.pragma('foreign_keys = OFF');
		await migrieren(db, geordnet);
		db.pragma('journal_mode = WAL');
		db.pragma('foreign_keys = ON');
		return db;
	} catch (fehler) {
		db.close();
		throw fehler;
	}
}

async function migrieren(db: Database.Database, migrationen: NummerierteMigration[]) {
	db.exec('BEGIN IMMEDIATE');
	const stand = Number(db.pragma('user_version', { simple: true }));
	const bekannt = migrationen.at(-1)?.nummer ?? 0;
	if (stand > bekannt) {
		throw new Error(
			`Die Datenbank ${db.name} hat Stand ${stand}, diese App kennt nur Stand ${bekannt}`
		);
	}

	const anstehend = migrationen.filter(({ nummer }) => nummer > stand);
	if (anstehend.length > 0 && hatTabellen(db))
		await kopieAnlegen(db.name, `vor-migration-${stand}`);
	for (const migration of anstehend) ausfuehren(db, migration);
	db.exec('COMMIT');
}

function hatTabellen(db: Database.Database): boolean {
	return db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table'").get() !== undefined;
}

function ausfuehren(db: Database.Database, { datei, nummer, sql }: NummerierteMigration): void {
	try {
		db.exec(sql);
		if (!db.inTransaction) throw new Error('Sie hat die Transaktion beendet');
		if (db.prepare('PRAGMA foreign_key_check').get()) {
			throw new Error('Sie hinterlässt verwaiste Fremdschlüssel');
		}
		db.pragma(`user_version = ${nummer}`);
	} catch (ursache) {
		throw new Error(`Migration ${datei} ist gescheitert: ${String(ursache)}`, { cause: ursache });
	}
}
