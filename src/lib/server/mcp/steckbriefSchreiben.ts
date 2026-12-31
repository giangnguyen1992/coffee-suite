import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { steckbriefLesen, steckbriefSchema, steckbriefSpeichern } from '../geschmack';
import { Abgelehnt } from './lesend';
import { personSchema } from './person';
import { schreibend, SCHREIBEND } from './schreibend';

export function steckbriefSchreibenAnbieten(server: McpServer, adresse: string): void {
	server.registerTool(
		'steckbriefSchreiben',
		{
			description:
				'Schreibt den Geschmackssteckbrief einer Person und ersetzt den alten. Nur, wenn jemand ' +
				'darum bittet. Lies davor mit geschmack und alle: true ihre Zeugnisse, und schreib immer ' +
				'neu daraus, nie aus dem alten Steckbrief. Sag auch, was noch unsicher ist. Höchstens zehn ' +
				'Sätze, jeder ist ein eigener Eintrag in saetze. Schreib Abkürzungen wie „z. B.“ und Daten ' +
				'wie „am 3. Mai“ aus und lass „…“ mitten im Satz weg, sie zählen sonst als Satzende. ' +
				'zahlDerBohnen zählt nur Bohnen mit vollständigem Zeugnis, also Stelle und ' +
				'Kaufurteil, und steht in der App dabei. Ohne genannte Person ist Giang gemeint.',
			inputSchema: z.strictObject({ person: personSchema(), ...steckbriefSchema.shape }),
			annotations: SCHREIBEND
		},
		schreibend(
			({ person: { kuerzel, name }, ueberschrift, saetze }, jetzt) => {
				const ergebnis = steckbriefSpeichern({ kuerzel, ueberschrift, saetze, jetzt });
				if (ergebnis === 'ohne-bohnen') {
					throw new Abgelehnt(
						`Zu ${name} gibt es noch keine Bohne auf der Geschmackskarte. Es braucht erst ein vollständiges Zeugnis, also Stelle und Kaufurteil.`
					);
				}
				return { ergebnis };
			},
			(_, { person: { kuerzel, name } }) => ({
				person: name,
				zahlDerBohnen: steckbriefLesen(kuerzel)?.zahlDerBohnen,
				link: new URL(`/geschmack?person=${kuerzel}`, adresse).href
			})
		)
	);
}
