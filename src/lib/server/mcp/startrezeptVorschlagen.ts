import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { startvorschlaegeVon, startvorschlagSpeichern } from '../bohnenkatalog';
import { druckverlaufAngabeSchema, ertragVon } from '../rezeptbuch';
import { bohnenname } from '../verlaufsstand';
import { bohnenlink } from './bohnenangaben';
import { Abgelehnt } from './lesend';
import { schreibend, SCHREIBEND } from './schreibend';

const vorschlagSchema = z.strictObject({
	begruendung: z
		.string()
		.trim()
		.min(1)
		.describe('Ein Satz samt Quelle, steht später am Rezept, höchstens 300 Zeichen'),
	dosis: z.number().optional(),
	verhaeltnis: z.number().optional().describe('Ertrag geteilt durch Dosis, 2 heißt 1:2'),
	temperatur: z.number().optional(),
	druckverlauf: druckverlaufAngabeSchema.optional()
});

export function startrezeptVorschlagenAnbieten(server: McpServer, adresse: string): void {
	server.registerTool(
		'startrezeptVorschlagen',
		{
			description:
				'Speichert zu einer neuen Bohne ein erstes Rezept für Milch, für Espresso oder für beide, ' +
				'aber erst nach einem Ja im Chat. Nur bei einer neuen Bohne: Gibt es schon ein Rezept ' +
				'dieser Art, nimm rezeptVorschlagen. Was du weglässt, kommt aus den Startwerten zum ' +
				'Röstgrad. Mehrere Werte auf einmal sind hier in Ordnung. dosis in g, ins Sieb passen ' +
				'höchstens rund 19 g. temperatur in °C, druckverlauf in bar und s. Einen Mahlgrad gibt es ' +
				'hier nicht, den schlägt die App beim Öffnen vor, also nenn auch im Chat keinen. Ein ' +
				'neuer Vorschlag ersetzt den alten derselben Art. Die Antwort nennt die fertigen Werte ' +
				'samt Ertrag. Zum Rezept wird der Vorschlag erst, wenn jemand in der App zum ersten Mal ' +
				'ein Getränk dieser Art antippt, bis dahin steht er dort nirgends.',
			inputSchema: z.strictObject({
				bohneId: z.int(),
				milch: vorschlagSchema.optional().describe('Für Flat White, Cappuccino und Latte'),
				espresso: vorschlagSchema.optional()
			}),
			annotations: SCHREIBEND
		},
		schreibend(
			(eingabe, jetzt) => {
				if (!eingabe.milch && !eingabe.espresso) {
					throw new Abgelehnt('Nenn milch oder espresso, mindestens eins davon.');
				}
				return startvorschlagSpeichern({ ...eingabe, jetzt });
			},
			(_, { bohneId, ...genannte }) => ({
				bohne: { id: bohneId, name: bohnenname(bohneId) },
				vorschlaege: startvorschlaegeVon(bohneId)
					.filter(({ art }) => genannte[art])
					.map((vorschlag) => ({ ...vorschlag, ertrag: ertragVon(vorschlag) })),
				link: bohnenlink(bohneId, adresse),
				wartet:
					'Zum Rezept wird das erst beim ersten Antippen eines Getränks dieser Art in der App.'
			})
		)
	);
}
