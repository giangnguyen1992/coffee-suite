import { z } from 'zod';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import { duelleVonClaude } from './duell';
import { angabenVon, gespeicherteLesen } from './rezeptversion';
import { verlauf } from './verlauf';

type Auswahl = { bohneId?: number; hoechstens: number };

const mahlgrade = z.array(
	z.object({
		id: z.number(),
		bohneId: z.number(),
		kuerzel: z.string().nullable(),
		von: z.number().nullable(),
		auf: z.number(),
		geaendertAm: zeitpunktAusText
	})
);

const vorschlaege = z.array(
	z.object({
		id: z.number(),
		bohneId: z.number(),
		striche: z.number(),
		begruendung: z.string(),
		zustand: z.enum(['offen', 'angenommen', 'abgelehnt', 'erledigt']),
		angelegtAm: zeitpunktAusText
	})
);

export function vonClaude(auswahl: Auswahl, jetzt: Date) {
	return {
		shots: verlauf({ ...auswahl, quelle: 'claude' }),
		rezeptversionen: rezeptversionenLesen(auswahl),
		duelle: duelleVonClaude(auswahl, jetzt),
		mahlgrade: mahlgradeLesen(auswahl),
		vorschlaege: vorschlaegeLesen(auswahl)
	};
}

function rezeptversionenLesen({ bohneId, hoechstens }: Auswahl) {
	return gespeicherteLesen(
		`rezeptversion.id IN (
			SELECT eine.id
			FROM rezeptversion AS eine JOIN rezept AS ihres ON ihres.id = eine.rezept_id
			WHERE eine.herkunft IN ('tipp-claude', 'entdecker-claude', 'von-hand-claude', 'startvorschlag')
				AND ihres.bohne_id = coalesce(?, ihres.bohne_id)
			ORDER BY eine.angelegt_am DESC, eine.id DESC LIMIT ?
		)`,
		bohneId ?? null,
		hoechstens
	).map(angabenVon);
}

function mahlgradeLesen({ bohneId, hoechstens }: Auswahl) {
	return mahlgrade.parse(
		datenbank()
			.prepare(
				`SELECT mahlgrad_aenderung.id, bohne_id AS bohneId, kuerzel, von, auf,
					geaendert_am AS geaendertAm
				FROM mahlgrad_aenderung
				JOIN packung ON packung.id = packung_id
				LEFT JOIN person ON person.id = person_id
				WHERE quelle = 'claude' AND bohne_id = coalesce(?, bohne_id)
				ORDER BY geaendert_am DESC, mahlgrad_aenderung.id DESC LIMIT ?`
			)
			.all(bohneId ?? null, hoechstens)
	);
}

function vorschlaegeLesen({ bohneId, hoechstens }: Auswahl) {
	return vorschlaege.parse(
		datenbank()
			.prepare(
				`SELECT mahlgrad_vorschlag.id, bohne_id AS bohneId, striche, begruendung, zustand,
					mahlgrad_vorschlag.angelegt_am AS angelegtAm
				FROM mahlgrad_vorschlag JOIN packung ON packung.id = packung_id
				WHERE herkunft = 'claude' AND bohne_id = coalesce(?, bohne_id)
				ORDER BY mahlgrad_vorschlag.angelegt_am DESC, mahlgrad_vorschlag.id DESC LIMIT ?`
			)
			.all(bohneId ?? null, hoechstens)
	);
}
