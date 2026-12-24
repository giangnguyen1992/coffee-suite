import { datenbank } from '../datenbank';
import { packungenLoeschen } from '../rezeptbuch';

export function loeschen({ bohneId }: { bohneId: number }): 'geloescht' | 'hat-shots' {
	return datenbank()
		.transaction(() => {
			const urteil = packungenLoeschen({ bohneId });
			if (urteil !== 'geloescht') return urteil;
			for (const befehl of [
				'DELETE FROM bohne_land WHERE bohne_id = ?',
				'DELETE FROM bohne_bild WHERE bohne_id = ?',
				'DELETE FROM startvorschlag WHERE bohne_id = ?',
				'DELETE FROM bohne WHERE id = ?'
			]) {
				datenbank().prepare(befehl).run(bohneId);
			}
			return urteil;
		})
		.immediate();
}
