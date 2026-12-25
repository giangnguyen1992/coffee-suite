import { z } from 'zod';
import { datenbank } from '../datenbank';
import { getraenkSchema, jaNein, jsonAusText, quelleSchema, zeitpunktAusText } from './werte';

export const GUELTIG = 'shot.verunglueckt = 0 AND shot.kein_shot = 0 AND shot.nur_verlauf = 0';

export const UEBERHOLT = `EXISTS (
	SELECT 1
	FROM shot AS spaeterer JOIN rezeptversion AS spaetere ON spaetere.id = spaeterer.rezeptversion_id
	WHERE spaetere.rezept_id = rezeptversion.rezept_id AND spaeterer.kein_shot = 0
		AND (spaeterer.zeitpunkt, spaeterer.rowid) > (shot.zeitpunkt, shot.rowid)
)`;

const messwert = z.number().positive().nullable();

export const kurveSchema = z.array(z.tuple([z.int().nonnegative(), z.int()])).min(1);

export const shotSchema = z.object({
	id: z.string().min(1),
	rezeptversionId: z.number(),
	packungId: z.number(),
	bestellungId: z.number().nullable(),
	zeitpunkt: z.date(),
	mahlgrad: z.number().min(0).max(100),
	dosis: z.number().min(6).max(30),
	ertrag: messwert,
	laufzeit: messwert,
	sekundenDisplay: messwert,
	werteVon: z.enum(['waage', 'hand']),
	kurve: kurveSchema.nullable(),
	quelle: quelleSchema
});

const eintraege = z.array(
	shotSchema.omit({ kurve: true }).extend({
		zeitpunkt: zeitpunktAusText,
		kuerzel: z.string(),
		bohneId: z.number(),
		getraenk: getraenkSchema,
		staerke: z.number().nullable(),
		geschmack: z.number().nullable(),
		verunglueckt: jaNein,
		keinShot: jaNein,
		nurVerlauf: jaNein
	})
);

export type Eintrag = z.infer<typeof eintraege>[number];
export type Shot = Eintrag & { kurve: z.infer<typeof kurveSchema> | null };

export function shot(id: string): Shot | null {
	return mitKurve(eintraegeLesen('shot.id = ?', id)[0]);
}

export function verlauf(): Eintrag[] {
	return eintraegeLesen('shot.kein_shot = 0');
}

export function vergleichsShot(besteRezeptversionId: number): Shot | null {
	return mitKurve(
		eintraegeLesen(`shot.rezeptversion_id = ? AND ${GUELTIG}`, besteRezeptversionId)[0]
	);
}

export function shotAendern({ id, keinShot }: { id: string; keinShot: boolean }): void {
	const { changes } = datenbank()
		.prepare('UPDATE shot SET kein_shot = ? WHERE id = ?')
		.run(Number(keinShot), id);
	if (changes === 0) throw new Error(`Den Shot ${id} gibt es nicht`);
}

function mitKurve(eintrag: Eintrag | undefined): Shot | null {
	if (!eintrag) return null;
	const punkte = datenbank()
		.prepare('SELECT punkte FROM kurve WHERE shot_id = ?')
		.pluck()
		.get(eintrag.id);
	return {
		...eintrag,
		kurve: punkte === undefined ? null : jsonAusText(kurveSchema).parse(punkte)
	};
}

export function eintraegeLesen(bedingung: string, ...werte: (string | number)[]): Eintrag[] {
	return eintraege.parse(
		datenbank()
			.prepare(
				`SELECT shot.id, shot.rezeptversion_id AS rezeptversionId, packung_id AS packungId,
					bestellung_id AS bestellungId, zeitpunkt, mahlgrad, shot.dosis, ertrag, laufzeit,
					sekunden_display AS sekundenDisplay, werte_von AS werteVon, quelle, staerke, geschmack,
					verunglueckt, kein_shot AS keinShot, nur_verlauf AS nurVerlauf,
					kuerzel, bohne_id AS bohneId, getraenk
				FROM shot
				JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
				JOIN rezept ON rezept.id = rezept_id
				JOIN person ON person.id = person_id
				WHERE ${bedingung} ORDER BY zeitpunkt DESC, shot.rowid DESC`
			)
			.all(...werte)
	);
}
