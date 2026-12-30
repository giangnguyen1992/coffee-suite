import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import {
	positionSchema,
	rebuyVerdictSchema,
	reviewsFor,
	saveReview,
	type ReviewKey
} from '../taste';
import { bohnenname } from '../verlaufsstand';
import { positionInGerman } from './geschmack';
import { Abgelehnt } from './lesend';
import { personSchema } from './person';
import { schreibend, SCHREIBEND } from './schreibend';

export function zeugnisEintragenAnbieten(server: McpServer, adresse: string): void {
	server.registerTool(
		'zeugnisEintragen',
		{
			description:
				'Trägt ein, was eine Person im Gespräch über eine Packung sagt: ihre Stelle auf der ' +
				'Geschmackskarte, ihr Kaufurteil oder beides. Trag nur ein, was jemand gesagt hat, und ' +
				'leite nie etwas aus Shots ab. Sag vor dem Speichern in Worten, wo die Bohne landet und ' +
				'wie das Kaufurteil lautet, und warte auf ein Ja. Ist die Stelle unklar, lass sie weg, ' +
				'dann zieht man die Figur in der App selbst. fruchtig geht von 0, schokoladig und ' +
				'nussig, bis 1, fruchtig und blumig, kraeftig von 0, mild, bis 1, kräftig. In Worten, am ' +
				'Beispiel fruchtig: bis 0,12 sehr schokoladig, bis 0,28 schokoladig, bis 0,41 eher ' +
				'schokoladig, um 0,5 kein Wort, ab 0,59 eher fruchtig, ab 0,72 fruchtig, ab 0,88 sehr ' +
				'fruchtig, bei kraeftig genauso mit mild und kräftig. Es braucht fünf gültige Shots der ' +
				'Person mit der offenen Packung, bei einer leeren einen. Wer schon geantwortet hat, darf ' +
				'immer ändern. Was du nicht nennst, bleibt. fehlt sagt, was zum vollständigen Zeugnis ' +
				'noch fehlt. packungId steht in bohnenSuchen. Ohne genannte Person ist Giang gemeint. ' +
				'Gibt Giang weiter, was Helena sagt, gehört es zu Helena.',
			inputSchema: z.strictObject({
				person: personSchema(),
				packungId: z.int(),
				stelle: z
					.strictObject({
						fruchtig: positionSchema.shape.fruity,
						kraeftig: positionSchema.shape.bold
					})
					.optional(),
				kaufurteil: rebuyVerdictSchema.optional()
			}),
			annotations: SCHREIBEND
		},
		schreibend(
			({ person, packungId, stelle, kaufurteil }, jetzt) => {
				if (!stelle && !kaufurteil) {
					throw new Abgelehnt('Nenn stelle oder kaufurteil, mindestens eins davon.');
				}
				if (!reviewsFor(packungId)) {
					throw new Abgelehnt(
						'Diese Packung gibt es nicht. bohnenSuchen nennt die richtigen Kennungen.'
					);
				}
				const result = saveReview({
					initial: person.kuerzel,
					bagId: packungId,
					position: stelle && { fruity: stelle.fruchtig, bold: stelle.kraeftig },
					rebuyVerdict: kaufurteil,
					source: 'claude',
					now: jetzt
				});
				if (result === 'closed') {
					throw new Abgelehnt(
						`${person.name} hat mit dieser Packung noch zu wenige gültige Shots. Es braucht fünf, solange sie offen ist, und einen, wenn sie leer ist.`
					);
				}
				return { result };
			},
			(_, { person, packungId }) => {
				const { beanId, position, rebuyVerdict } = zeugnisVerlangen({
					initial: person.kuerzel,
					bagId: packungId
				});
				return {
					person: person.name,
					bohne: { id: beanId, name: bohnenname(beanId) },
					stelle: position && positionInGerman(position),
					kaufurteil: rebuyVerdict,
					fehlt: [position ? [] : 'stelle', rebuyVerdict ? [] : 'kaufurteil'].flat(),
					link: new URL(`/zeugnis/${packungId}?person=${person.kuerzel}`, adresse).href
				};
			}
		)
	);
}

function zeugnisVerlangen({ initial: kuerzel, bagId: packungId }: ReviewKey) {
	const packung = reviewsFor(packungId);
	const zeugnis = packung?.persons.find((eines) => eines.initial === kuerzel);
	if (!packung || !zeugnis) {
		throw new Error(`Das Zeugnis von ${kuerzel} zu Packung ${packungId} fehlt`);
	}
	return { ...zeugnis, beanId: packung.beanId };
}
