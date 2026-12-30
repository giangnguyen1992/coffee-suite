import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { search, type FoundBean } from '../beanCatalog';
import {
	getraenkSchema,
	packungenVon,
	rezeptversionen,
	roestgradSchema,
	startwerte,
	type Roestgrad
} from '../rezeptbuch';
import { bohnenangaben, bohnenlink, startingSuggestionsInGerman } from './bohnenangaben';
import { bohneVerlangen, lesend } from './lesend';
import { personSchema, type Person } from './person';
import { rezeptMitMahlgrad } from './rezeptangaben';
import { abSchema, ohneLeeres, seiteFuellen } from './seite';
import { zeitpunktAlsText } from './zeit';

const STATE_IN_GERMAN = { open: 'offen', unopened: 'im-schrank', finished: 'getrunken' };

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
				'Packung. startvorschlaege sind erste Rezepte von Claude: Sie gelten, wenn jemand zum ' +
				'ersten Mal ein Getränk dieser Art antippt. zurBesten.grund sagt, warum die ' +
				'Rezeptversion die beste ist. Dosis und Ertrag in g, Temperatur in °C, Druck in bar, ' +
				'Zeiten in s. ertrag am Rezept ist das Ziel. laufzeit zählt ab dem ersten Tropfen, ein ' +
				'höherer Mahlgrad ist gröber. Ohne genannte Person ist Giang gemeint.',
			inputSchema: z.strictObject({
				person: personSchema(),
				suche: z.string().optional(),
				roestgrad: roestgradSchema.optional(),
				bohneId: z.int().optional(),
				ab: abSchema
			}),
			annotations: { readOnlyHint: true }
		},
		lesend(({ person, suche, roestgrad, bohneId, ab }) => {
			if (bohneId !== undefined) bohneVerlangen(bohneId);
			return seiteFuellen(
				{
					eintraege: search({ query: suche, roastLevel: roestgrad, beanId: bohneId }),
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

function bohneLesen(bohne: FoundBean, { kuerzel }: Person, adresse: string) {
	const { id: bohneId } = bohne;
	const startvorschlaege = startingSuggestionsInGerman(bohneId);
	return {
		id: bohneId,
		...bohnenangaben(bohne),
		zustand: STATE_IN_GERMAN[bohne.state],
		link: bohnenlink(bohneId, adresse),
		startvorschlaege: startvorschlaege.length > 0 ? startvorschlaege : null,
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
