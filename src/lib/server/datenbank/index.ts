import Database from 'better-sqlite3';
import { datenbankPfadLesen } from '../umgebung';
import { datenbankOeffnen } from './oeffnen';

let verbindung: Database.Database | undefined;

export async function datenbankStarten(): Promise<void> {
	const neue = await datenbankOeffnen(datenbankPfadLesen());
	verbindung?.close();
	verbindung = neue;
}

export function datenbank(): Database.Database {
	if (!verbindung) throw new Error('Die Datenbank ist noch nicht gestartet');
	return verbindung;
}

export function datenbankPruefen(): void {
	personenLesen(datenbank());
	const ohneCache = new Database(datenbank().name, { readonly: true });
	try {
		personenLesen(ohneCache);
	} finally {
		ohneCache.close();
	}
}

function personenLesen(db: Database.Database): void {
	db.prepare('SELECT count(*) FROM person').get();
}
