import { z } from 'zod';
import { datenbank } from '../datenbank';
import { darfAntworten, hatGueltigeShots } from './berechtigung';
import { istVollstaendig, packungLesen, zeugnisLesen } from './zeugnis';

const gezeigte = z.array(z.object({ bohneId: z.number(), packungId: z.number() }));

const NOCH_LEER = {
	stelle: null,
	kaufurteil: null,
	quelle: 'app' as const,
	spaeterGesagt: false,
	wirdGefragt: true
};

export function zeugnisseVon(packungId: number) {
	const packung = packungLesen(packungId);
	if (!packung) return null;
	const personen = personenLesen().flatMap((kuerzel) => {
		const wahl = { kuerzel, packungId };
		const zeugnis = zeugnisLesen(wahl);
		if (!darfAntworten(wahl, packung, zeugnis)) return [];
		const { wirdGefragt, ...antwort } = zeugnis ?? NOCH_LEER;
		return {
			kuerzel,
			...antwort,
			istVollstaendig: istVollstaendig(zeugnis),
			wirdGefragt: wirdGefragt && packung.leerAm !== null && hatGueltigeShots(wahl, 1)
		};
	});
	return { packungId, ...packung, personen };
}

export function zeugnispackungen() {
	const zeilen = datenbank()
		.prepare(
			`SELECT bohne.id AS bohneId, packung.id AS packungId
			FROM bohne JOIN packung ON packung.id = (
				SELECT id FROM packung WHERE bohne_id = bohne.id AND geoeffnet_am IS NOT NULL
				ORDER BY leer_am IS NOT NULL, leer_am DESC, id DESC LIMIT 1
			)`
		)
		.all();
	return gezeigte.parse(zeilen).flatMap(({ bohneId, packungId }) => {
		const personen = zeugnisseVon(packungId)?.personen ?? [];
		return personen.length > 0 ? [{ bohneId, packungId, personen }] : [];
	});
}

function personenLesen(): string[] {
	return z
		.array(z.string())
		.parse(datenbank().prepare('SELECT kuerzel FROM person ORDER BY id').pluck().all());
}
