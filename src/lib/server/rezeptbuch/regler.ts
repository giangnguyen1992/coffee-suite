import { z } from 'zod';
import { datenbank } from '../datenbank';
import { istBeantwortbar } from './fristen';
import { mengeBeurteilen, ertragVon } from './mengenregel';
import type { Gespeicherte } from './rezeptversion';
import { eintraegeLesen, GUELTIG, UEBERHOLT } from './shot';
import { getraenkSchema, jaNein, zeitpunktAusText } from './werte';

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
		eingemahlen: jaNein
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
			if (eintraegeLesen('shot.id = ?', shotId).length === 0) {
				throw new Error(`Den Shot ${shotId} gibt es nicht`);
			}
			if (befragbareLesen('shot.id = ?', jetzt, shotId).length === 0) return 'geschlossen';
			datenbank()
				.prepare('UPDATE shot SET staerke = @staerke, geschmack = @geschmack WHERE id = @shotId')
				.run({ ...regler, shotId });
			return 'gespeichert';
		})
		.immediate();
}

export function reglerDerBesten(beste: Gespeicherte): Regler {
	const beantwortete = eintraegeLesen(
		`${GUELTIG} AND (staerke IS NOT NULL OR geschmack IS NOT NULL) AND (
			shot.rezeptversion_id = ? OR shot.id IN (
				SELECT shot_id FROM beste_wechsel WHERE rezeptversion_id = ? AND grund = 'neues-ziel'
			)
		)`,
		beste.id,
		beste.id
	);
	const juengster = beantwortete.find(
		({ ertrag }) => mengeBeurteilen(ertrag, ertragVon(beste)) === 'getroffen'
	);
	return reglerSchema.parse(juengster ?? { staerke: null, geschmack: null });
}

export function befragbareLesen(bedingung: string, jetzt: Date, ...werte: (string | number)[]) {
	const zeilen = datenbank()
		.prepare(
			`SELECT shot.id AS shotId, kuerzel, rezept.bohne_id AS bohneId, getraenk, zeitpunkt, ertrag,
				${GUELTIG} AS shotGueltig, ${UEBERHOLT} AS ueberholt,
				eingemahlen_am IS NOT NULL AS eingemahlen
			FROM shot
			JOIN packung ON packung.id = shot.packung_id
			JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
			JOIN rezept ON rezept.id = rezept_id
			JOIN person ON person.id = person_id
			WHERE ${bedingung} ORDER BY zeitpunkt, shot.rowid`
		)
		.all(...werte);
	return befragte
		.parse(zeilen)
		.filter((shot) => shot.eingemahlen && istBeantwortbar(jetzt, shot))
		.map(({ shotId, kuerzel, bohneId, getraenk, zeitpunkt, ertrag }) => ({
			shotId,
			kuerzel,
			bohneId,
			getraenk,
			zeitpunkt,
			ertrag
		}));
}
