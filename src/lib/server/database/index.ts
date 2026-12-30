import Database from 'better-sqlite3';
import { readDatabasePath } from '../environment';
import { openDatabase } from './open';

export { scheduleNightlyBackups } from './nightly';

let connection: Database.Database | undefined;

export async function startDatabase(path = readDatabasePath()): Promise<void> {
	const opened = await openDatabase(path);
	connection?.close();
	connection = opened;
}

export function database(): Database.Database {
	if (!connection) throw new Error('The database has not been started yet');
	return connection;
}

export function inTransaction<Result>(run: () => Result): Result {
	return database().transaction(run).immediate();
}

export function checkDatabase(): void {
	readPersons(database());
	const uncached = new Database(database().name, { readonly: true });
	try {
		readPersons(uncached);
	} finally {
		uncached.close();
	}
}

function readPersons(db: Database.Database): void {
	db.prepare('SELECT count(*) FROM person').get();
}
