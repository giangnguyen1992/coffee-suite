import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, quelleSchema, zeitpunktAusText } from '../datenbank/spalten';
import { WEGGEFALLEN } from './weggefallen';
import { gespeichertesGetraenkSchema, RECHENREST } from './werte';

export const GUELTIG = 'shot.verunglueckt = 0 AND shot.kein_shot = 0 AND shot.nur_verlauf = 0';

export const UEBERHOLT = `(${WEGGEFALLEN} OR EXISTS (
	SELECT 1
	FROM shot AS spaeterer JOIN rezeptversion AS spaetere ON spaetere.id = spaeterer.rezeptversion_id
	WHERE spaetere.rezept_id = rezeptversion.rezept_id AND spaeterer.kein_shot = 0
		AND (spaeterer.zeitpunkt, spaeterer.rowid) > (shot.zeitpunkt, shot.rowid)
))`;

export const MIT_EINGESTELLTEM_MAHLGRAD = `abs(shot.mahlgrad - rezeptversion.mahlgrad_abstand - (
	SELECT auf FROM mahlgrad_aenderung
	WHERE mahlgrad_aenderung.packung_id = shot.packung_id AND geaendert_am <= shot.zeitpunkt
	ORDER BY geaendert_am DESC, mahlgrad_aenderung.id DESC LIMIT 1
)) < ${RECHENREST}`;

export function ohneMarke(shotSpalte: string): string {
	return `NOT EXISTS (SELECT 1 FROM shot WHERE shot.id = ${shotSpalte} AND NOT (${GUELTIG}))`;
}

export const SHOTS_MIT_REZEPT = `FROM shot
	JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
	JOIN rezept ON rezept.id = rezept_id
	JOIN person ON person.id = person_id`;

export const OHNE_GRENZE = -1;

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
	quelle: quelleSchema,
	verunglueckt: z.literal(true).optional()
});

const eintraege = z.array(
	shotSchema.omit({ kurve: true }).extend({
		zeitpunkt: zeitpunktAusText,
		kuerzel: z.string(),
		bohneId: z.number(),
		getraenk: gespeichertesGetraenkSchema,
		gezogenAls: gespeichertesGetraenkSchema,
		staerke: z.number().nullable(),
		geschmack: z.number().nullable(),
		verunglueckt: jaNein,
		keinShot: jaNein,
		nurVerlauf: jaNein
	})
);

export type GespeicherterShot = z.infer<typeof eintraege>[number];

export function gibtShot(bedingung: string, ...werte: (string | number)[]): boolean {
	return jaNein.parse(
		datenbank()
			.prepare(`SELECT EXISTS (SELECT 1 FROM shot WHERE ${bedingung})`)
			.pluck()
			.get(...werte)
	);
}

export function shotVerlangen(id: string): GespeicherterShot {
	const [gesuchter] = eintraegeLesen('shot.id = ?', id);
	if (!gesuchter) throw new Error(`Den Shot ${id} gibt es nicht`);
	return gesuchter;
}

export function eintraegeLesen(
	bedingung: string,
	...werte: (string | number)[]
): GespeicherterShot[] {
	return juengsteLesen(OHNE_GRENZE, bedingung, ...werte);
}

export function juengsteLesen(
	hoechstens: number,
	bedingung: string,
	...werte: (string | number)[]
): GespeicherterShot[] {
	return eintraege.parse(
		datenbank()
			.prepare(
				`SELECT shot.id, shot.rezeptversion_id AS rezeptversionId, packung_id AS packungId,
					bestellung_id AS bestellungId, zeitpunkt, mahlgrad, shot.dosis, ertrag, laufzeit,
					sekunden_display AS sekundenDisplay, werte_von AS werteVon, quelle, staerke, geschmack,
					verunglueckt, kein_shot AS keinShot, nur_verlauf AS nurVerlauf,
					kuerzel, bohne_id AS bohneId, getraenk,
					coalesce(gezogen_als, getraenk) AS gezogenAls
				${SHOTS_MIT_REZEPT}
				WHERE ${bedingung} ORDER BY zeitpunkt DESC, shot.rowid DESC
				LIMIT ?`
			)
			.all(...werte, hoechstens)
	);
}
