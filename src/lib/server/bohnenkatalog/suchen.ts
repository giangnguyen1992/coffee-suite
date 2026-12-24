import { z } from 'zod';
import { datenbank } from '../datenbank';
import {
	getraenkSchema,
	quelleSchema,
	rezept,
	roestdatumSchema,
	zeitpunktAusText
} from '../rezeptbuch';
import { gespeicherteAngaben, HERKUNFT } from './bohne';

const gefundene = z.array(
	gespeicherteAngaben.extend({
		id: z.number(),
		quelle: quelleSchema,
		zustand: z.enum(['offen', 'im-schrank', 'getrunken']),
		imSchrank: z.number(),
		roestdatum: roestdatumSchema.nullable(),
		geoeffnetAm: zeitpunktAusText.nullable(),
		bildVom: zeitpunktAusText.nullable()
	})
);

const rezepte = z.array(
	z.object({
		personId: z.number(),
		kuerzel: z.string(),
		name: z.string(),
		getraenk: getraenkSchema
	})
);

export type Gefundene = ReturnType<typeof suchen>[number];

export function suchen() {
	return lesen('TRUE');
}

export function karte(id: number): Gefundene | null {
	return lesen('bohne.id = ?', id)[0] ?? null;
}

function lesen(bedingung: string, ...werte: number[]) {
	const zeilen = datenbank()
		.prepare(
			`SELECT bohne.id, name, roestgrad, roesterei, arabica_anteil AS arabicaAnteil, entkoffeiniert,
				geschmackswoerter, shoplink, pastellfarbe, aufbereitung, region, varietaet, anbauhoehe,
				quelle, ${HERKUNFT}, roestdatum, geoeffnet_am AS geoeffnetAm, geaendert_am AS bildVom,
				CASE
					WHEN gezeigte.id IS NULL OR leer_am IS NOT NULL THEN 'getrunken'
					WHEN geoeffnet_am IS NOT NULL THEN 'offen'
					ELSE 'im-schrank'
				END AS zustand,
				(
					SELECT count(*) FROM packung
					WHERE bohne_id = bohne.id AND geoeffnet_am IS NULL AND leer_am IS NULL
				) AS imSchrank
			FROM bohne
			LEFT JOIN bohne_bild ON bohne_bild.bohne_id = bohne.id
			LEFT JOIN packung AS gezeigte ON gezeigte.id = (
				SELECT id FROM packung WHERE bohne_id = bohne.id
				ORDER BY leer_am IS NULL DESC, geoeffnet_am IS NOT NULL DESC,
					coalesce(leer_am, angelegt_am) DESC, id DESC
				LIMIT 1
			)
			WHERE ${bedingung}
			ORDER BY coalesce(leer_am, geoeffnet_am, gezeigte.angelegt_am) DESC, bohne.id DESC`
		)
		.all(...werte);
	return gefundene.parse(zeilen).map((bohne) => ({
		...bohne,
		mahlgrade: bohne.zustand === 'offen' ? mahlgradeLesen(bohne.id) : []
	}));
}

function mahlgradeLesen(bohneId: number) {
	const reihe = getraenkSchema.options;
	const vorhandene = rezepte.parse(
		datenbank()
			.prepare(
				`SELECT person_id AS personId, kuerzel, name, getraenk
				FROM rezept JOIN person ON person.id = person_id WHERE bohne_id = ?`
			)
			.all(bohneId)
	);
	return vorhandene
		.sort(
			(a, b) => a.personId - b.personId || reihe.indexOf(a.getraenk) - reihe.indexOf(b.getraenk)
		)
		.flatMap(({ kuerzel, name, getraenk }) => {
			const mahlgrad = rezept({ kuerzel, bohneId, getraenk })?.beste.mahlgrad ?? null;
			return mahlgrad === null ? [] : [{ kuerzel, name, getraenk, mahlgrad }];
		});
}
