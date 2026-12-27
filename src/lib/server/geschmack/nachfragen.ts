import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, zeitpunktAusText } from '../datenbank/spalten';
import { hatGueltigeShots } from './berechtigung';
import { VOLLSTAENDIG, type Zeugniswahl } from './zeugnis';

const gefragte = z.array(
	z.object({
		packungId: z.number(),
		bohneId: z.number(),
		bohne: z.string(),
		leerAm: zeitpunktAusText,
		istVollstaendig: jaNein,
		spaeterGesagt: jaNein
	})
);

export type OffenesZeugnis = z.infer<typeof gefragte>[number];

export function offeneZeugnisse({ kuerzel }: { kuerzel: string }): OffenesZeugnis[] {
	return gefragteLesen(kuerzel);
}

export function spaeter({
	kuerzel,
	packungId,
	weissNichtMehr,
	jetzt
}: Zeugniswahl & { weissNichtMehr: boolean; jetzt: Date }):
	| 'fragt-nochmal'
	| 'beendet'
	| 'geschlossen' {
	return datenbank()
		.transaction(() => {
			const [offenes] = gefragteLesen(kuerzel, packungId);
			if (!offenes) return 'geschlossen';
			if (weissNichtMehr && offenes.spaeterGesagt) {
				frageBeenden({ kuerzel, packungId });
				return 'beendet';
			}
			datenbank()
				.prepare(
					`INSERT INTO zeugnis (person_id, packung_id, spaeter_gesagt, wird_gefragt, quelle,
						geaendert_am)
					SELECT id, @packungId, 1, 1, 'app', @am FROM person WHERE kuerzel = @kuerzel
					ON CONFLICT DO UPDATE SET spaeter_gesagt = 1`
				)
				.run({ kuerzel, packungId, am: jetzt.toISOString() });
			return 'fragt-nochmal';
		})
		.immediate();
}

export function frageBeenden({ kuerzel, packungId }: Zeugniswahl): void {
	datenbank()
		.prepare(
			`UPDATE zeugnis SET wird_gefragt = 0
			WHERE packung_id = ? AND person_id = (SELECT id FROM person WHERE kuerzel = ?)`
		)
		.run(packungId, kuerzel);
}

function gefragteLesen(kuerzel: string, packungId: number | null = null): OffenesZeugnis[] {
	const zeilen = datenbank()
		.prepare(
			`SELECT packung.id AS packungId, bohne_id AS bohneId, bohne.name AS bohne, leer_am AS leerAm,
				${VOLLSTAENDIG} AS istVollstaendig, coalesce(spaeter_gesagt, 0) AS spaeterGesagt
			FROM packung
			JOIN bohne ON bohne.id = bohne_id
			LEFT JOIN zeugnis ON packung_id = packung.id
				AND person_id = (SELECT id FROM person WHERE kuerzel = @kuerzel)
			WHERE leer_am IS NOT NULL AND coalesce(wird_gefragt, 1) = 1
				AND packung.id = coalesce(@packungId, packung.id)
			ORDER BY leer_am DESC, packung.id DESC`
		)
		.all({ kuerzel, packungId });
	return gefragte
		.parse(zeilen)
		.filter((offenes) => hatGueltigeShots({ kuerzel, packungId: offenes.packungId }, 1));
}
