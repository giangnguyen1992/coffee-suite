import type { McpServer } from '@modelcontextprotocol/server';
import { z } from 'zod';
import { herkunftskennung } from '#lib/laender.ts';
import { bean, detailsSchema, saveDictatedBean } from '../beanCatalog';
import { packungenVon, roestdatumSchema } from '../rezeptbuch';
import { bohnenangaben, bohnenlink } from './bohnenangaben';
import { schreibend, SCHREIBEND } from './schreibend';

const angaben = detailsSchema.shape;
const nullIstLeer = (liste: string[] | null) => liste ?? [];

const herkunftSchema = z
	.array(z.string())
	.nullable()
	.transform(nullIstLeer)
	.transform((namen, pruefung) =>
		namen.map((name) => {
			const kennung = herkunftskennung(name);
			if (kennung === undefined) {
				pruefung.addIssue(
					`Die Herkunft „${name}“ kennt die App nicht. Nenn den deutschen Namen in genauer Schreibung wie „Äthiopien“ oder den Ländercode wie „ET“. Passt beides nicht, lass herkunft in diesem Aufruf ganz weg.`
				);
				return name;
			}
			return kennung;
		})
	)
	.pipe(angaben.origin.removeDefault());

const geschmackswoerterSchema = z
	.array(z.string())
	.nullable()
	.transform(nullIstLeer)
	.transform((eintraege) => eintraege.flatMap(amKommaTrennen))
	.pipe(angaben.tastingNotes.removeDefault());

const angabenAufAnsage = z.strictObject({
	name: angaben.name.optional(),
	roestgrad: angaben.roastLevel.optional(),
	roesterei: angaben.roaster.removeDefault().optional(),
	herkunft: herkunftSchema
		.optional()
		.describe('Deutsche Namen wie in bohnenSuchen, bei einer Mischung mehrere'),
	region: angaben.region.removeDefault().optional().describe('Etwa Sidamo'),
	varietaet: angaben.variety.removeDefault().optional(),
	anbauhoehe: angaben.altitude.removeDefault().optional(),
	aufbereitung: angaben.processing.removeDefault().optional(),
	arabicaAnteil: angaben.arabicaShare.removeDefault().optional().describe('In Prozent'),
	entkoffeiniert: angaben.isDecaf.removeDefault().optional(),
	geschmackswoerter: geschmackswoerterSchema.optional().describe('Höchstens fünf, auf Deutsch'),
	shoplink: angaben.shopLink.removeDefault().optional()
});

export function bohneSpeichernAnbieten(server: McpServer, adresse: string): void {
	server.registerTool(
		'bohneSpeichern',
		{
			description:
				'Legt eine Bohne samt Packung an, trägt eine nachgekaufte Packung ein oder berichtigt ' +
				'Angaben und Röstdatum. Sieh immer erst mit bohnenSuchen nach, ob es die Bohne schon ' +
				'gibt. Neue Bohne: angaben mit name und roestgrad, ohne bohneId. Nachgekauft: bohneId und ' +
				'neuePackung: true. Röstdatum einer Packung berichtigen: bohneId, packungId und ' +
				'roestdatum. Angaben berichtigen: bohneId und in angaben nur, was sich ändert, null leert ' +
				'ein Feld. Mit angaben geht beides auch in einem Aufruf. herkunft und geschmackswoerter ' +
				'ersetzen immer die ganze Liste, nenn darin also auch, was bleiben soll. Rate nie: Was ' +
				'weder auf der Tüte noch im Shop steht, bleibt weg, und fehlt der Röstgrad, frag nach. ' +
				'Widersprechen sich beide, gilt die Tüte vor dem Shop. herkunft nennt Länder. Eine Großregion ' +
				'(Mittelamerika, Südamerika, Afrika, Asien und Pazifik) nur, wenn weder Tüte noch Shop das ' +
				'Land nennen. Gibt es die Bohne vielleicht schon, kommt eine Absage: trotzdem: true erst, ' +
				'wenn jemand gesagt hat, dass es eine andere ist. Die Packung liegt im Schrank. Öffnen, ' +
				'leer melden und löschen geht nur in der App. link führt zur Karte.',
			inputSchema: z.strictObject({
				bohneId: z.int().optional().describe('Kennung aus bohnenSuchen'),
				angaben: angabenAufAnsage.optional(),
				neuePackung: z.boolean().optional(),
				packungId: z.int().optional().describe('Kennung aus bohnenSuchen'),
				roestdatum: roestdatumSchema
					.nullable()
					.optional()
					.describe('JJJJ-MM-TT, null nimmt es weg'),
				trotzdem: z.boolean().optional()
			}),
			annotations: SCHREIBEND
		},
		schreibend(
			({ bohneId, angaben, neuePackung, packungId, roestdatum, trotzdem }, jetzt) =>
				saveDictatedBean({
					beanId: bohneId,
					details: angaben && dictatedDetails(angaben),
					newBag: neuePackung,
					bagId: packungId,
					roastDate: roestdatum,
					force: trotzdem,
					now: jetzt
				}),
			({ beanId: bohneId, bagId: packungId }) => {
				const gespeicherte = bean(bohneId);
				if (!gespeicherte) throw new Error(`Die Bohne ${bohneId} fehlt nach dem Speichern`);
				const packung = packungenVon(bohneId).find(({ id }) => id === packungId);
				return {
					bohne: { id: bohneId, ...bohnenangaben(gespeicherte) },
					packung: packung ? { id: packung.id, roestdatum: packung.roestdatum } : null,
					link: bohnenlink(bohneId, adresse)
				};
			}
		)
	);
}

function dictatedDetails(given: z.output<typeof angabenAufAnsage>) {
	return {
		name: given.name,
		roastLevel: given.roestgrad,
		roaster: given.roesterei,
		origin: given.herkunft,
		region: given.region,
		variety: given.varietaet,
		altitude: given.anbauhoehe,
		processing: given.aufbereitung,
		arabicaShare: given.arabicaAnteil,
		isDecaf: given.entkoffeiniert,
		tastingNotes: given.geschmackswoerter,
		shopLink: given.shoplink
	};
}

function amKommaTrennen(eintrag: string): string[] {
	const woerter = eintrag
		.split(',')
		.map((wort) => wort.trim())
		.filter(Boolean);
	return woerter.length > 0 ? woerter : [''];
}
