import { z } from 'zod';
import { landname } from '#lib/laender.ts';
import { datenbank } from '../datenbank';
import { quelleSchema, zeitpunktAusText } from '../datenbank/spalten';
import {
	getraenkSchema,
	rezept,
	roestdatumSchema,
	WEGGEFALLEN,
	type Roestgrad
} from '../rezeptbuch';
import { vergleichbar } from './angaben';
import { gespeicherteAngaben, HERKUNFT } from './bohne';

const gefundene = z.array(
	gespeicherteAngaben.extend({
		id: z.number(),
		quelle: quelleSchema,
		zustand: z.enum(['offen', 'im-schrank', 'getrunken']),
		imSchrank: z.number(),
		roestdatum: roestdatumSchema.nullable(),
		geoeffnetAm: zeitpunktAusText.nullable(),
		offenePackungId: z.number().nullable(),
		naechstePackungId: z.number().nullable(),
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

const IM_SCHRANK = `FROM packung
	WHERE bohne_id = bohne.id AND geoeffnet_am IS NULL AND leer_am IS NULL`;

export type Gefundene = ReturnType<typeof suchen>[number];

type Suchfilter = { suche?: string; roestgrad?: Roestgrad; bohneId?: number };

export function suchen({ suche = '', roestgrad, bohneId }: Suchfilter = {}) {
	const woerter = vergleichbar(suche).split(' ').filter(Boolean);
	return lesen(
		'bohne.id = coalesce(?, bohne.id) AND roestgrad = coalesce(?, roestgrad)',
		bohneId ?? null,
		roestgrad ?? null
	).filter((bohne) => {
		const text = suchtextVon(bohne);
		return woerter.every((wort) => text.includes(wort));
	});
}

function suchtextVon(bohne: z.infer<typeof gefundene>[number]): string {
	const { name, roesterei, herkunft, region, varietaet, aufbereitung, geschmackswoerter } = bohne;
	const laender = herkunft.map(landname);
	return vergleichbar(
		[name, roesterei, ...laender, region, varietaet, aufbereitung, ...geschmackswoerter].join('\n')
	);
}

export function vorraetige(): Gefundene[] {
	return lesen('coalesce(offene.id, naechste.id) IS NOT NULL');
}

export function karte(id: number): Gefundene | null {
	return lesen('bohne.id = ?', id)[0] ?? null;
}

function lesen(bedingung: string, ...werte: (string | number | null)[]) {
	const zeilen = datenbank()
		.prepare(
			`SELECT bohne.id, name, roestgrad, roesterei, arabica_anteil AS arabicaAnteil, entkoffeiniert,
				geschmackswoerter, shoplink, pastellfarbe, aufbereitung, region, varietaet, anbauhoehe,
				quelle, ${HERKUNFT}, gezeigte.roestdatum, gezeigte.geoeffnet_am AS geoeffnetAm,
				offene.id AS offenePackungId, naechste.id AS naechstePackungId, geaendert_am AS bildVom,
				CASE
					WHEN offene.id IS NOT NULL THEN 'offen'
					WHEN naechste.id IS NOT NULL THEN 'im-schrank'
					ELSE 'getrunken'
				END AS zustand,
				(SELECT count(*) ${IM_SCHRANK}) AS imSchrank
			FROM bohne
			LEFT JOIN bohne_bild ON bohne_bild.bohne_id = bohne.id
			LEFT JOIN packung AS offene ON offene.bohne_id = bohne.id
				AND offene.geoeffnet_am IS NOT NULL AND offene.leer_am IS NULL
			LEFT JOIN packung AS naechste ON naechste.id = (
				SELECT id ${IM_SCHRANK} ORDER BY angelegt_am, id LIMIT 1
			)
			LEFT JOIN packung AS gezeigte ON gezeigte.id = coalesce(offene.id, naechste.id, (
				SELECT id FROM packung WHERE bohne_id = bohne.id ORDER BY leer_am DESC, id DESC LIMIT 1
			))
			WHERE ${bedingung}
			ORDER BY coalesce(
				gezeigte.leer_am, gezeigte.geoeffnet_am, (SELECT max(angelegt_am) ${IM_SCHRANK})
			) DESC, bohne.id DESC`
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
				FROM rezept JOIN person ON person.id = person_id
				WHERE bohne_id = ? AND NOT ${WEGGEFALLEN}`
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
