import { datenbank } from '../datenbank';
import { quelleSchema, type Quelle } from '../datenbank/spalten';
import { darfAntworten } from './berechtigung';
import { frageBeenden } from './nachfragen';
import {
	hatGeantwortet,
	istVollstaendig,
	kaufurteilSchema,
	packungLesen,
	stelleSchema,
	zeugnisLesen,
	type Kaufurteil,
	type Stelle,
	type Zeugniswahl
} from './zeugnis';

type Antwort = { stelle?: Stelle; kaufurteil?: Kaufurteil; quelle: Quelle };

export function zeugnisSpeichern({
	kuerzel,
	packungId,
	jetzt,
	...eingabe
}: Zeugniswahl & Antwort & { jetzt: Date }): 'gespeichert' | 'geschlossen' {
	const wahl = { kuerzel, packungId };
	const antwort = {
		stelle: stelleSchema.optional().parse(eingabe.stelle),
		kaufurteil: kaufurteilSchema.optional().parse(eingabe.kaufurteil),
		quelle: quelleSchema.parse(eingabe.quelle)
	};
	const bestaetigtNur = !antwort.stelle && !antwort.kaufurteil;
	return datenbank()
		.transaction(() => {
			const packung = packungLesen(packungId);
			const bisheriges = zeugnisLesen(wahl);
			if (!packung || !darfAntworten(wahl, packung, hatGeantwortet(bisheriges))) {
				return 'geschlossen';
			}
			if (bestaetigtNur && !istVollstaendig(bisheriges)) return 'geschlossen';
			if (!bestaetigtNur) antwortEintragen(wahl, antwort, jetzt);
			if (packung.leerAm && istVollstaendig(zeugnisLesen(wahl))) frageBeenden(wahl);
			return 'gespeichert';
		})
		.immediate();
}

function antwortEintragen(
	wahl: Zeugniswahl,
	{ stelle, kaufurteil, quelle }: Antwort,
	jetzt: Date
): void {
	datenbank()
		.prepare(
			`INSERT INTO zeugnis (person_id, packung_id, schokoladig_fruchtig, mild_kraeftig, kaufurteil,
				spaeter_gesagt, wird_gefragt, quelle, kaufurteil_quelle, geaendert_am)
			SELECT id, @packungId, @fruchtig, @kraeftig, @kaufurteil, 0, 1, @quelle, @kaufurteilQuelle, @am
			FROM person WHERE kuerzel = @kuerzel
			ON CONFLICT DO UPDATE SET
				schokoladig_fruchtig = coalesce(excluded.schokoladig_fruchtig, schokoladig_fruchtig),
				mild_kraeftig = coalesce(excluded.mild_kraeftig, mild_kraeftig),
				kaufurteil = coalesce(excluded.kaufurteil, kaufurteil),
				quelle = iif(excluded.schokoladig_fruchtig IS NULL, quelle, excluded.quelle),
				kaufurteil_quelle = coalesce(excluded.kaufurteil_quelle, kaufurteil_quelle),
				geaendert_am = excluded.geaendert_am`
		)
		.run({
			...wahl,
			fruchtig: stelle?.fruchtig ?? null,
			kraeftig: stelle?.kraeftig ?? null,
			kaufurteil: kaufurteil ?? null,
			quelle,
			kaufurteilQuelle: kaufurteil ? quelle : null,
			am: jetzt.toISOString()
		});
}
