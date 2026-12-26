import { z } from 'zod';
import { GROSSREGIONEN, grossregionenErsetzen, LAENDER } from '#lib/laender.ts';
import { PASTELLFARBEN } from '#lib/pastellfarben.ts';
import { roestgradSchema } from '../rezeptbuch';

const herkunftSchema = z.enum(
	[...LAENDER.map(({ land }) => land), ...GROSSREGIONEN.map(({ grossregion }) => grossregion)],
	'Diese Herkunft kennt die App nicht.'
);
export const pastellfarbeSchema = z.enum(
	PASTELLFARBEN.map(({ pastellfarbe }) => pastellfarbe),
	'Diese Farbe gibt es nicht.'
);

const text = (hoechstens: number) =>
	z.string().trim().max(hoechstens, `Höchstens ${hoechstens} Zeichen.`);
const leerIstNull = (eingabe: string) => eingabe || null;
const freiwilligerText = text(80).transform(leerIstNull).nullable().default(null);

export const vergleichbar = (eingabe: string) =>
	eingabe.normalize('NFC').toLowerCase().replace(/\s+/g, ' ');

const jedesEinmal = (eintraege: string[]) =>
	new Set(eintraege.map(vergleichbar)).size === eintraege.length;

const ANTEIL = 'Eine ganze Zahl von 0 bis 100.';
const LINK = 'Der Link muss mit http:// oder https:// anfangen.';

export const angabenSchema = z.object({
	name: text(80).min(1, 'Der Name fehlt.'),
	roestgrad: z.enum(roestgradSchema.options, 'Wähle einen Röstgrad.'),
	roesterei: freiwilligerText,
	region: freiwilligerText,
	varietaet: freiwilligerText,
	anbauhoehe: freiwilligerText,
	aufbereitung: freiwilligerText,
	arabicaAnteil: z.int(ANTEIL).min(0, ANTEIL).max(100, ANTEIL).nullable().default(null),
	entkoffeiniert: z.boolean().default(false),
	herkunft: z
		.array(herkunftSchema)
		.refine(jedesEinmal, 'Jede Herkunft nur einmal.')
		.transform(grossregionenErsetzen)
		.default([]),
	geschmackswoerter: z
		.array(text(30).min(1, 'Ein Geschmackswort ist leer.'))
		.max(5, 'Höchstens fünf Geschmackswörter.')
		.refine(jedesEinmal, 'Jedes Geschmackswort nur einmal.')
		.default([]),
	shoplink: text(500)
		.transform(leerIstNull)
		.pipe(
			z
				.url('Das ist kein gültiger Link.')
				.regex(/^https?:\/\//i, LINK)
				.nullable()
		)
		.nullable()
		.default(null),
	pastellfarbe: pastellfarbeSchema.nullable().default(null)
});

export type Angaben = z.output<typeof angabenSchema>;
