import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, zeitpunktAusText } from '../datenbank/spalten';
import { bleibtAussenVor } from './auffaellig';
import { einmahlungLesen } from './einmahlung';
import { istBeantwortbar } from './fristen';
import { mengeBeurteilen, ertragVon } from './mengenregel';
import type { Gespeicherte } from './rezeptversion';
import { eintraegeLesen, GUELTIG, shotVerlangen, UEBERHOLT } from './shot';
import { WEGGEFALLEN } from './weggefallen';
import { getraenkSchema } from './werte';

const stufe = z.int().min(-2).max(2).nullable();
const reglerSchema = z.object({ staerke: stufe, geschmack: stufe });
export type Regler = z.infer<typeof reglerSchema>;

const befragte = z.array(
	z.object({
		shotId: z.string(),
		kuerzel: z.string(),
		bohneId: z.number(),
		getraenk: getraenkSchema,
		zeitpunkt: zeitpunktAusText,
		ertrag: z.number().nullable(),
		shotGueltig: jaNein,
		ueberholt: jaNein,
		packungId: z.number()
	})
);

export function reglerSetzen({
	shotId,
	jetzt,
	...eingabe
}: Regler & { shotId: string; jetzt: Date }): 'gespeichert' | 'geschlossen' {
	const regler = reglerSchema.parse(eingabe);
	return datenbank()
		.transaction(() => {
			shotVerlangen(shotId);
			if (!nimmtReglerAn(shotId, jetzt)) return 'geschlossen';
			datenbank()
				.prepare('UPDATE shot SET staerke = @staerke, geschmack = @geschmack WHERE id = @shotId')
				.run({ ...regler, shotId });
			return 'gespeichert';
		})
		.immediate();
}

export function nimmtReglerAn(shotId: string, jetzt: Date): boolean {
	return befragbareLesen('shot.id = ?', jetzt, shotId).length > 0;
}

export function reglerDerBesten(beste: Gespeicherte): Regler {
	const beantwortete = eintraegeLesen(
		`${GUELTIG} AND (staerke IS NOT NULL OR geschmack IS NOT NULL) AND (
			shot.rezeptversion_id = ? OR shot.id IN (
				SELECT shot_id FROM beste_wechsel WHERE rezeptversion_id = ?
			)
		)`,
		beste.id,
		beste.id
	);
	const juengster = beantwortete.find(
		({ id, ertrag }) =>
			mengeBeurteilen(ertrag, ertragVon(beste)) === 'getroffen' && !bleibtAussenVor(id)
	);
	return reglerSchema.parse(juengster ?? { staerke: null, geschmack: null });
}

export function befragbareLesen(bedingung: string, jetzt: Date, ...werte: (string | number)[]) {
	const zeilen = datenbank()
		.prepare(
			`SELECT shot.id AS shotId, kuerzel, rezept.bohne_id AS bohneId, getraenk, zeitpunkt, ertrag,
				${GUELTIG} AS shotGueltig, ${UEBERHOLT} AS ueberholt,
				packung_id AS packungId
			FROM shot
			JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
			JOIN rezept ON rezept.id = rezept_id
			JOIN person ON person.id = person_id
			WHERE ${bedingung} AND NOT ${WEGGEFALLEN} ORDER BY zeitpunkt, shot.rowid`
		)
		.all(...werte);
	return befragte
		.parse(zeilen)
		.filter((shot) => istBeantwortbar(jetzt, shot) && einmahlungLesen(shot.packungId) !== null)
		.map(({ shotId, kuerzel, bohneId, getraenk, zeitpunkt, ertrag }) => ({
			shotId,
			kuerzel,
			bohneId,
			getraenk,
			zeitpunkt,
			ertrag
		}));
}
