import { datenbank } from '../datenbank';
import { hatShots, jaNein, jsonAusText, quelleSchema, zeitpunktAusText } from '../rezeptbuch';
import { angabenSchema, pastellfarbeSchema } from './angaben';

const { geschmackswoerter, herkunft } = angabenSchema.shape;

export const gespeicherteAngaben = angabenSchema.extend({
	entkoffeiniert: jaNein,
	geschmackswoerter: jsonAusText(geschmackswoerter),
	herkunft: jsonAusText(herkunft),
	pastellfarbe: pastellfarbeSchema
});

const gespeicherte = gespeicherteAngaben.extend({
	quelle: quelleSchema,
	angelegtAm: zeitpunktAusText
});

export const HERKUNFT = `(
	SELECT json_group_array(land ORDER BY rowid) FROM bohne_land WHERE bohne_id = bohne.id
) AS herkunft`;

export type Bohne = NonNullable<ReturnType<typeof bohne>>;

export function bohne(id: number) {
	const zeile = datenbank()
		.prepare(
			`SELECT name, roestgrad, roesterei, arabica_anteil AS arabicaAnteil, entkoffeiniert,
				geschmackswoerter, shoplink, pastellfarbe, aufbereitung, region, varietaet, anbauhoehe,
				quelle, angelegt_am AS angelegtAm, ${HERKUNFT}
			FROM bohne WHERE id = ?`
		)
		.get(id);
	return zeile ? { ...gespeicherte.parse(zeile), hatShots: hatShots(id) } : null;
}
