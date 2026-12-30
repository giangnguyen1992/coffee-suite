import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createBackup } from './backup';
import {
	orderMigrations,
	repoMigrations,
	type Migration,
	type NumberedMigration
} from './migrations';

export async function openDatabase(
	path: string,
	migrations: Migration[] = repoMigrations
): Promise<Database.Database> {
	const ordered = orderMigrations(migrations);
	mkdirSync(dirname(path), { recursive: true });
	const db = new Database(path);
	try {
		db.pragma('foreign_keys = OFF');
		await migrate(db, ordered);
		db.pragma('journal_mode = WAL');
		db.pragma('foreign_keys = ON');
		return db;
	} catch (error) {
		db.close();
		throw error;
	}
}

async function migrate(db: Database.Database, migrations: NumberedMigration[]) {
	db.exec('BEGIN IMMEDIATE');
	const version = Number(db.pragma('user_version', { simple: true }));
	const known = migrations.at(-1)?.number ?? 0;
	if (version > known) {
		throw new Error(
			`The database ${db.name} has version ${version}, this app only knows version ${known}`
		);
	}

	const pending = migrations.filter(({ number }) => number > version);
	if (pending.length > 0 && hasTables(db)) await createBackup(db.name, `vor-migration-${version}`);
	for (const migration of pending) run(db, migration);
	db.exec('COMMIT');
}

function hasTables(db: Database.Database): boolean {
	return db.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table'").get() !== undefined;
}

function run(db: Database.Database, { file, number, sql }: NumberedMigration): void {
	try {
		db.exec(sql);
		if (!db.inTransaction) throw new Error('It ended the transaction');
		if (db.prepare('PRAGMA foreign_key_check').get()) {
			throw new Error('It leaves orphaned foreign keys');
		}
		db.pragma(`user_version = ${number}`);
	} catch (cause) {
		throw new Error(`Migration ${file} failed: ${String(cause)}`, { cause });
	}
}
