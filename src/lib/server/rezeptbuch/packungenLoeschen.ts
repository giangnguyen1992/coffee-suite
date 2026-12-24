import { datenbank } from '../datenbank';
import { bohneVerlangen } from './packung';

const PACKUNGEN = 'SELECT id FROM packung WHERE bohne_id = ?';
const REZEPTE = 'SELECT id FROM rezept WHERE bohne_id = ?';
const REZEPTVERSIONEN = `SELECT id FROM rezeptversion WHERE rezept_id IN (${REZEPTE})`;

export function hatShots(bohneId: number): boolean {
	return (
		datenbank().prepare(`SELECT 1 FROM shot WHERE packung_id IN (${PACKUNGEN})`).get(bohneId) !==
		undefined
	);
}

export function packungenLoeschen({ bohneId }: { bohneId: number }): 'geloescht' | 'hat-shots' {
	return datenbank()
		.transaction(() => {
			bohneVerlangen(bohneId);
			if (hatShots(bohneId)) return 'hat-shots';
			for (const befehl of [
				`DELETE FROM bestellung WHERE packung_id IN (${PACKUNGEN})`,
				`DELETE FROM mahlgrad_aenderung WHERE packung_id IN (${PACKUNGEN})`,
				`DELETE FROM mahlgrad_vorschlag WHERE packung_id IN (${PACKUNGEN})`,
				`DELETE FROM beste_wechsel WHERE rezeptversion_id IN (${REZEPTVERSIONEN})`,
				'UPDATE rezept SET start_rezeptversion_id = NULL WHERE bohne_id = ?',
				`DELETE FROM rezeptversion WHERE rezept_id IN (${REZEPTE})`,
				'DELETE FROM rezept WHERE bohne_id = ?',
				'DELETE FROM packung WHERE bohne_id = ?'
			]) {
				datenbank().prepare(befehl).run(bohneId);
			}
			return 'geloescht';
		})
		.immediate();
}
