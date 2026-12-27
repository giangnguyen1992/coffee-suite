import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { landname } from '#lib/laender.ts';
import { angabenSchema, suchen, type Gefundene } from '../bohnenkatalog';
import {
	getraenkSchema,
	packungenVon,
	rezeptversionen,
	roestgradSchema,
	startwerte,
	type Roestgrad
} from '../rezeptbuch';
import { bohneVerlangen, lesend } from './lesend';
import { personSchema, type Person } from './person';
import { rezeptMitMahlgrad } from './rezeptangaben';
import { abSchema, ohneLeeres, seiteFuellen } from './seite';
import { zeitpunktAlsText } from './zeit';

const gezeigteAngaben = angabenSchema.omit({ pastellfarbe: true });

export function bohnenSuchenAnbieten(server: McpServer, adresse: string): void {
	server.registerTool(
		'bohnenSuchen',
		{
			description:
				'Liest den Bohnenkatalog: Angaben, Packungen, Link zur Bohnenkarte und je Getränk die ' +
				'beste Rezeptversion der Person, dazu immer die Startwerte je Röstgrad für Milch und ' +
				'Espresso. Ohne Angaben kommen alle Bohnen. suche trifft, wenn jedes Wort in Name, ' +
				'Rösterei, Herkunft, Region, Varietät, Aufbereitung oder Geschmackswörtern vorkommt. ' +
				'Steht bei weitere etwas, ruf das Tool mit denselben Angaben und diesem ab noch einmal ' +
				'auf. An Bohne, Packung und Rezept fehlt, was leer oder falsch ist: ohne leerAm ist die ' +
				'Packung nicht leer, ohne geoeffnetAm noch zu. mahlgrad steht nur bei einer offenen ' +
				'Packung. zurBesten.grund sagt, warum die Rezeptversion die beste ist. Dosis und Ertrag ' +
				'in g, Temperatur in °C, Druck in bar, Zeiten in s. ertrag am Rezept ist das Ziel. ' +
				'laufzeit zählt ab dem ersten Tropfen, ein höherer Mahlgrad ist gröber. Ohne genannte ' +
				'Person ist Giang gemeint.',
			inputSchema: z.strictObject({
				person: personSchema(),
				suche: z.string().optional(),
				roestgrad: roestgradSchema.optional(),
				bohneId: z.int().optional(),
				ab: abSchema
			}),
			annotations: { readOnlyHint: true }
		},
		lesend(({ person, ab, ...filter }) => {
			if (filter.bohneId !== undefined) bohneVerlangen(filter.bohneId);
			return seiteFuellen(
				{
					eintraege: suchen(filter),
					ab,
					lesen: (bohne) => ohneLeeres(bohneLesen(bohne, person, adresse))
				},
				(bohnen, weitere) => ({
					person: person.name,
					bohnen,
					weitere,
					startwerte: {
						hell: startwerteLesen('hell'),
						mittel: startwerteLesen('mittel'),
						dunkel: startwerteLesen('dunkel')
					}
				})
			);
		})
	);
}

function bohneLesen(bohne: Gefundene, { kuerzel }: Person, adresse: string) {
	const { id: bohneId, zustand } = bohne;
	const angaben = gezeigteAngaben.parse(bohne);
	return {
		id: bohneId,
		...angaben,
		herkunft: angaben.herkunft.map(landname),
		zustand,
		link: new URL(`/bohnen/${bohneId}`, adresse).href,
		packungen: packungenVon(bohneId).map(({ geoeffnetAm, leerAm, ...packung }) =>
			ohneLeeres({
				...packung,
				geoeffnetAm: geoeffnetAm && zeitpunktAlsText(geoeffnetAm),
				leerAm: leerAm && zeitpunktAlsText(leerAm)
			})
		),
		rezepte: getraenkSchema.options.flatMap((getraenk) => {
			const beste = rezeptversionen({ kuerzel, bohneId, getraenk }).find((eine) => eine.istBeste);
			if (!beste) return [];
			const zurBesten = beste.zurBesten && { grund: beste.zurBesten.grund };
			return ohneLeeres({ ...rezeptMitMahlgrad(beste), zurBesten });
		})
	};
}

function startwerteLesen(roestgrad: Roestgrad) {
	return { milch: startwerte(roestgrad, 'milch'), espresso: startwerte(roestgrad, 'espresso') };
}
