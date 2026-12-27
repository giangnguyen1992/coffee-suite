import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import {
	duellurteilSchema,
	getraenkSchema,
	shot,
	shotAufAnsage,
	type Nachtrag
} from '../rezeptbuch';
import { Abgelehnt, bohneVerlangen } from './lesend';
import { personenname, personSchema } from './person';
import { naechsteLesen } from './rezeptangaben';
import { schreibend, SCHREIBEND } from './schreibend';
import { reglerangaben, shotzeile } from './shotzeile';
import { zeitpunktLesen } from './zeit';

const stufe = z.int().min(-2).max(2).optional();

const nachtragSchema = z.strictObject({
	bohneId: z.int(),
	getraenk: getraenkSchema,
	zeitpunkt: z
		.string()
		.regex(/^\d{4}-\d\d-\d\d \d\d:\d\d$/)
		.optional()
		.describe('Ortszeit, JJJJ-MM-TT HH:MM, ohne Angabe jetzt'),
	rezeptversionId: z.int().optional().describe('Nur, wenn jemand die Version nennt')
});

export function shotEintragenAnbieten(server: McpServer): void {
	server.registerTool(
		'shotEintragen',
		{
			description:
				'Trägt zu einem Shot ein, was jemand gesagt hat: Werte, Urteil, Regler und die Marken ' +
				'„verunglückt“ und „kein Shot“. Eine klare Ansage trägst du sofort ein, eine eigene Idee ' +
				'erst nach einem Ja. Trag nur ein, was ausdrücklich gesagt wurde, und leite Urteil und ' +
				'Regler nie aus Kurve oder Zeit ab. Nachfragen darfst du. Nenn beim Korrigieren im Chat ' +
				'den alten und den neuen Wert, sie stehen unter geaendert. Entweder nennst du shotId, ' +
				'oder du trägst mit nachtrag einen Shot nach, der noch fehlt. Hat ihn jemand angetippt, ' +
				'steht er unter offeneBestellungen in ueberblick: Nimm dessen angetipptAm als zeitpunkt. ' +
				'Ein Shot zählt höchstens 48 Stunden lang und nur, wenn danach keiner mit demselben ' +
				'Rezept kam, so lange gehen auch Urteil und Regler. urteil vergleicht mit dem ' +
				'Vergleichs-Shot, besser heißt, der neue war besser. staerke geht von -2, zu schwach, bis ' +
				'2, zu kräftig, geschmack von -2, sauer, bis 2, bitter, 0 passt. „Bisschen“ ist Stufe 1, ' +
				'„voll“ oder „viel zu“ Stufe 2. laufzeit zählt ab dem ersten Tropfen, sekundenDisplay ab ' +
				'dem Knopf. Geht ein Teil nicht, ist nichts gespeichert. naechste sagt, was danach ' +
				'drankommt. person zählt nur beim Nachtragen, ohne Angabe ist Giang gemeint. Gibt Giang ' +
				'weiter, was Helena sagt, gehört es zu Helena.',
			inputSchema: z.strictObject({
				person: personSchema(),
				shotId: z.string().optional().describe('Kennung aus ueberblick oder verlauf'),
				nachtrag: nachtragSchema.optional(),
				ertrag: z.number().optional().describe('In g'),
				laufzeit: z.number().optional().describe('In s'),
				sekundenDisplay: z.number().optional().describe('In s'),
				mahlgrad: z.number().optional().describe('Zahl an der Mühle bei diesem Shot'),
				verunglueckt: z.boolean().optional().describe('false nimmt die Marke zurück'),
				keinShot: z.boolean().optional().describe('false nimmt die Marke zurück'),
				urteil: duellurteilSchema.optional(),
				staerke: stufe,
				geschmack: stufe
			}),
			annotations: SCHREIBEND
		},
		schreibend(
			({ person, shotId, nachtrag, ...angaben }, jetzt) => {
				const ziel = zielLesen(person.kuerzel, shotId, nachtrag);
				if (shotId !== undefined && Object.values(angaben).every((wert) => wert === undefined)) {
					throw new Abgelehnt('Nenn mindestens eine Angabe, die am Shot gelten soll.');
				}
				return shotAufAnsage({ ...ziel, ...angaben, jetzt });
			},
			({ shotId, geaendert }, _, jetzt) => {
				const eingetragener = shot(shotId);
				if (!eingetragener) throw new Error(`Der Shot ${shotId} fehlt nach dem Eintragen`);
				return {
					person: personenname(eingetragener.kuerzel),
					shot: { ...shotzeile(eingetragener, jetzt), ...reglerangaben(eingetragener) },
					geaendert,
					naechste: naechsteLesen(eingetragener, jetzt)
				};
			}
		)
	);
}

function zielLesen(
	kuerzel: string,
	shotId: string | undefined,
	nachtrag: z.infer<typeof nachtragSchema> | undefined
): { shotId: string } | { nachtrag: Nachtrag } {
	if (shotId !== undefined && nachtrag === undefined) return { shotId };
	if (shotId !== undefined || nachtrag === undefined) {
		throw new Abgelehnt('Nenn entweder shotId oder nachtrag, genau eins davon.');
	}
	bohneVerlangen(nachtrag.bohneId);
	const { zeitpunkt: text, ...weiteres } = nachtrag;
	const zeitpunkt = text === undefined ? undefined : zeitpunktLesen(text);
	if (zeitpunkt === null) {
		throw new Abgelehnt(`Den Zeitpunkt ${text} gab es nicht. Prüf Datum und Uhrzeit.`);
	}
	return { nachtrag: { kuerzel, ...weiteres, zeitpunkt } };
}
