import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { mahlgradAufAnsage } from '../rezeptbuch';
import { bohnenname } from '../verlaufsstand';
import { getraenkAngabe } from './getraenk';
import { bohneVerlangen } from './lesend';
import { personenname, personSchema } from './person';
import { naechsteLesen, versionVerlangen } from './rezeptangaben';
import { schreibend, SCHREIBEND } from './schreibend';

export function mahlgradEintragenAnbieten(server: McpServer): void {
	server.registerTool(
		'mahlgradEintragen',
		{
			description:
				'Trägt den Mahlgrad ein, auf dem die Mühle für ein Rezept jetzt steht. Nur, wenn jemand ' +
				'sagt, dass er ihn eingestellt hat, dann aber sofort. Eine eigene Idee schlägst du mit ' +
				'rezeptVorschlagen oder mitrueckenVorschlagen vor. Solange die Packung nicht eingemahlen ' +
				'ist oder ein Vorschlag zum Mitrücken offen ist, rücken alle Rezepte der Bohne mit, sonst ' +
				'gilt die Zahl nur für dieses Rezept. betroffene nennt, für wen sie gilt, mit von und ' +
				'auf: Sag dazu, wen es noch betrifft. istBeste heißt, die Rezeptversion mit dieser Zahl ' +
				'ist die beste, naechste sagt, was als Nächstes drankommt. Den Mahlgrad an einem ' +
				'einzelnen Shot korrigiert shotEintragen. Ohne genannte Person ist Giang gemeint. Gibt ' +
				'Giang weiter, was Helena eingestellt hat, gehört es zu Helena.',
			inputSchema: z.strictObject({
				person: personSchema(),
				bohneId: z.int(),
				getraenk: getraenkAngabe,
				mahlgrad: z.number().describe('Zahl an der Mühle in halben Strichen, höher ist gröber')
			}),
			annotations: SCHREIBEND
		},
		schreibend(
			({ person: { kuerzel }, ...eingabe }, jetzt) => {
				bohneVerlangen(eingabe.bohneId);
				return mahlgradAufAnsage({ kuerzel, ...eingabe, jetzt });
			},
			({ rezeptversionId, betroffene }, { person, bohneId, getraenk }, jetzt) => ({
				person: person.name,
				bohne: { id: bohneId, name: bohnenname(bohneId) },
				getraenk,
				betroffene: betroffene.map(({ kuerzel, ...betroffenes }) => ({
					person: personenname(kuerzel),
					...betroffenes
				})),
				istBeste: versionVerlangen(rezeptversionId).istBeste,
				naechste: naechsteLesen({ kuerzel: person.kuerzel, bohneId, getraenk }, jetzt)
			})
		)
	);
}
