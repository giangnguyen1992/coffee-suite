import { z } from 'zod';
import { GROSSREGIONEN, grossregionenErsetzen, LAENDER } from '#lib/laender.ts';
import { PASTELLFARBEN } from '#lib/pastellfarben.ts';
import { roestgradSchema } from '../rezeptbuch';

const originSchema = z.enum(
	[
		...LAENDER.map(({ land: country }) => country),
		...GROSSREGIONEN.map(({ grossregion: macroRegion }) => macroRegion)
	],
	'Diese Herkunft kennt die App nicht.'
);
export const pastelColorSchema = z.enum(
	PASTELLFARBEN.map(({ pastellfarbe: pastelColor }) => pastelColor),
	'Diese Farbe gibt es nicht.'
);

const text = (limit: number) => z.string().trim().max(limit, `Höchstens ${limit} Zeichen.`);
const emptyAsNull = (input: string) => input || null;
const optionalText = text(80).transform(emptyAsNull).nullable().default(null);

export const comparable = (input: string) =>
	input.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');

const allUnique = (entries: string[]) => new Set(entries.map(comparable)).size === entries.length;

const SHARE_MESSAGE = 'Eine ganze Zahl von 0 bis 100.';
const LINK_MESSAGE = 'Der Link muss mit http:// oder https:// anfangen.';

export const detailsSchema = z.object({
	name: text(80).min(1, 'Der Name fehlt.'),
	roastLevel: z.enum(roestgradSchema.options, 'Wähle einen Röstgrad.'),
	roaster: optionalText,
	region: optionalText,
	variety: optionalText,
	altitude: optionalText,
	processing: optionalText,
	arabicaShare: z
		.int(SHARE_MESSAGE)
		.min(0, SHARE_MESSAGE)
		.max(100, SHARE_MESSAGE)
		.nullable()
		.default(null),
	isDecaf: z.boolean().default(false),
	origin: z
		.array(originSchema)
		.refine(allUnique, 'Jede Herkunft nur einmal.')
		.transform(grossregionenErsetzen)
		.default([]),
	tastingNotes: z
		.array(text(30).min(1, 'Ein Geschmackswort ist leer.'))
		.max(5, 'Höchstens fünf Geschmackswörter.')
		.refine(allUnique, 'Jedes Geschmackswort nur einmal.')
		.default([]),
	shopLink: text(500)
		.transform(emptyAsNull)
		.pipe(
			z
				.url('Das ist kein gültiger Link.')
				.regex(/^https?:\/\//i, LINK_MESSAGE)
				.nullable()
		)
		.nullable()
		.default(null),
	pastelColor: pastelColorSchema.nullable().default(null)
});

export type Details = z.output<typeof detailsSchema>;
