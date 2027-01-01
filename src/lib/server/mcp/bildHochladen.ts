import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { karte } from '../bohnenkatalog';
import { BILDTOKEN_MINUTEN, bildtokenAusstellen } from '../zugang';
import { bohnenlink } from './bohnenangaben';
import { Abgelehnt, beantwortet, Unbekannt } from './lesend';
import { SCHREIBEND } from './schreibend';

export function bildHochladenAnbieten(server: McpServer, adresse: string): void {
	server.registerTool(
		'bildHochladen',
		{
			description:
				'Gibt eine Adresse, an die du das Bild einer Bohne per Code schickst. Gespeichert ist es ' +
				'erst, wenn befehl gelaufen ist und die Antwort „gespeichert“ sagt: Setz darin für DATEI ' +
				'den Pfad der Bilddatei ein. Erlaubt sind JPEG, PNG und WebP bis 15 MB. Die Adresse gilt ' +
				`${BILDTOKEN_MINUTEN} Minuten, für diese eine Bohne und für ein Bild. Hol sie erst, wenn die ` +
				'Datei fertig ist, und zeig sie niemandem. Hat die Bohne schon ein Bild, kommt eine ' +
				'Absage: ersetzen: true erst, wenn jemand gesagt hat, dass ein neues Bild hin soll, denn ' +
				'das alte ist danach weg. link führt zur Karte.',
			inputSchema: z.strictObject({
				bohneId: z.int().describe('Kennung aus bohnenSuchen'),
				ersetzen: z.boolean().optional()
			}),
			annotations: SCHREIBEND
		},
		beantwortet(({ bohneId, ersetzen = false }, jetzt) => {
			const bohne = karte(bohneId);
			if (!bohne) {
				throw new Unbekannt(
					'Diese Bohne gibt es nicht. bohnenSuchen nennt die richtigen Kennungen.'
				);
			}
			const { name, bildVom } = bohne;
			if (bildVom && !ersetzen) {
				throw new Abgelehnt(
					`${name} hat schon ein Bild. Hat jemand gesagt, dass ein neues hin soll, nimm ersetzen: true.`
				);
			}
			const token = bildtokenAusstellen({ bohneId, bildVom }, jetzt);
			const ziel = new URL(`/bildannahme/${token}`, adresse).href;
			return {
				bohne: { id: bohneId, name },
				befehl: `curl -sS -H 'Content-Type: application/octet-stream' --data-binary '@DATEI' '${ziel}'`,
				gueltigMinuten: BILDTOKEN_MINUTEN,
				link: bohnenlink(bohneId, adresse)
			};
		})
	);
}
