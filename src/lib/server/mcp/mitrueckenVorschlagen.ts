import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { mitrueckenVorschlagen } from '../rezeptbuch';
import { bohnenname } from '../verlaufsstand';
import { bohneVerlangen } from './lesend';
import { personenname } from './person';
import { schreibend, SCHREIBEND } from './schreibend';

export function mitrueckenVorschlagenAnbieten(server: McpServer, adresse: string): void {
	server.registerTool(
		'mitrueckenVorschlagen',
		{
			description:
				'Schlägt vor, die Mahlgrade aller Rezepte einer Bohne um gleich viele Striche zu ändern, ' +
				'aber erst nach einem Ja im Chat. Nur wegen der Laufzeit, nie wegen des Geschmacks: Für ' +
				'einen anderen Geschmack ist rezeptVorschlagen da. striche ist negativ für feiner, ' +
				'positiv für gröber. Sag, wen es betrifft, die Antwort nennt es unter betroffene mit ' +
				'Mahlgrad von und auf. Der Vorschlag ersetzt einen offenen und gilt erst, wenn ihn jemand ' +
				'in der App annimmt. Er steht dort, sobald jemand ein Getränk mit dieser Bohne antippt. ' +
				'Erfinde nichts über einen Shot, und sag dazu, wenn die Zahl der Striche geschätzt ist.',
			inputSchema: z.strictObject({
				bohneId: z.int(),
				striche: z.number().describe('In halben Strichen, nicht 0'),
				begruendung: z.string().trim().min(1).describe('Steht am Vorschlag, höchstens 300 Zeichen')
			}),
			annotations: SCHREIBEND
		},
		schreibend(
			(eingabe, jetzt) => {
				bohneVerlangen(eingabe.bohneId);
				return mitrueckenVorschlagen({ ...eingabe, jetzt });
			},
			({ betroffene }, { bohneId }) => ({
				bohne: { id: bohneId, name: bohnenname(bohneId) },
				betroffene: betroffene.map(({ kuerzel, ...betroffenes }) => ({
					person: personenname(kuerzel),
					...betroffenes
				})),
				link: new URL('/', adresse).href
			})
		)
	);
}
