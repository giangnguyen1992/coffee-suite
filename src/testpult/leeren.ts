import { datenbank } from '#lib/server/datenbank/index.ts';
import { laufendenShotBeenden } from '#lib/server/theke/index.ts';

export function leerenUndFuellen(fuellen: () => void): void {
	if (process.env.BOHNZO_ORT === 'server') {
		throw new Error('Mit BOHNZO_ORT=server leert das Testpult keine Datenbank');
	}
	const db = datenbank();
	const tabellen = db
		.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name <> 'person'")
		.pluck();
	db.transaction(() => {
		db.pragma('defer_foreign_keys = ON');
		for (const tabelle of tabellen.all()) db.exec(`DELETE FROM ${String(tabelle)}`);
		db.exec('UPDATE person SET figur = NULL');
		fuellen();
	}).immediate();
	laufendenShotBeenden();
}
