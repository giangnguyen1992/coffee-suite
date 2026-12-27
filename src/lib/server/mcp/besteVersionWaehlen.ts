import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { besteAufAnsage } from '../rezeptbuch';
import { bohnenname } from '../verlaufsstand';
import { personenname } from './person';
import { naechsteLesen, versionVerlangen } from './rezeptangaben';
import { schreibend, SCHREIBEND } from './schreibend';

export function besteVersionWaehlenAnbieten(server: McpServer): void {
	server.registerTool(
		'besteVersionWaehlen',
		{
			description:
				'Geht zu einer älteren Rezeptversion zurück und macht sie zur besten. Nur auf Ansage, etwa ' +
				'„nimm wieder das von letzter Woche“. Eine eigene Idee dazu erst nach einem Ja. Es geht ' +
				'nur mit einer Version, zu der es einen gültigen Shot gibt. Welche gemeint ist, zeigt ' +
				'verlauf, bei Zweifeln frag nach. naechste sagt, was als Nächstes drankommt. Gibt Giang ' +
				'weiter, was Helena sagt, gehört es zu Helena: Nimm dann eine Version aus ihrem Rezept.',
			inputSchema: z.strictObject({
				rezeptversionId: z.int().describe('Kennung aus verlauf, nicht die Nummer')
			}),
			annotations: SCHREIBEND
		},
		schreibend(
			(eingabe, jetzt) => besteAufAnsage({ ...eingabe, jetzt }),
			(_, { rezeptversionId }, jetzt) => {
				const gewaehlte = versionVerlangen(rezeptversionId);
				const { kuerzel, bohneId, getraenk, nummer } = gewaehlte;
				return {
					person: personenname(kuerzel),
					bohne: { id: bohneId, name: bohnenname(bohneId) },
					getraenk,
					nummer,
					naechste: naechsteLesen(gewaehlte, jetzt)
				};
			}
		)
	);
}
