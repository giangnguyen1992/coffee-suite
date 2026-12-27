import { z } from 'zod';

export const getraenkSchema = z.enum(['milchgetraenk', 'espresso']);
export type Getraenk = z.infer<typeof getraenkSchema>;
export const gespeichertesGetraenkSchema = z.enum([
	...getraenkSchema.options,
	'flat-white',
	'cappuccino',
	'latte'
]);
export type GespeichertesGetraenk = z.infer<typeof gespeichertesGetraenkSchema>;

export const roestgradSchema = z.enum(['hell', 'mittel', 'dunkel']);
export type Roestgrad = z.infer<typeof roestgradSchema>;

export const startherkunftSchema = z.enum([
	'eigenes-milchgetraenk',
	'andere-person',
	'startvorschlag',
	'tabelle'
]);

export const herkunftSchema = z.enum([
	...startherkunftSchema.options,
	'von-hand',
	'von-hand-claude',
	'tipp',
	'tipp-claude',
	'entdecker',
	'entdecker-claude',
	'neues-ziel'
]);
export type Herkunft = z.infer<typeof herkunftSchema>;

export const wechselgrundSchema = z.enum(['start', 'duell', 'von-hand', 'neues-ziel']);
export type Wechselgrund = z.infer<typeof wechselgrundSchema>;
export const gespeicherterWechselgrundSchema = z.enum([...wechselgrundSchema.options, 'verfallen']);

export const quelleSchema = z.enum(['app', 'claude']);
export type Quelle = z.infer<typeof quelleSchema>;

export const jaNein = z.literal([0, 1]).transform(Boolean);

const dauer = z.number().positive();
const druck = z.number().nonnegative();

export const druckverlaufSchema = z.strictObject({
	vorbruehen: z.strictObject({ dauer, druck, durchfluss: z.number().positive() }).nullable(),
	stufen: z.array(z.strictObject({ druck, dauer })).min(1),
	abfall: z.strictObject({ dauer, druck }).nullable()
});
export type Druckverlauf = z.infer<typeof druckverlaufSchema>;

export const druckverlaufAngabeSchema: z.ZodType<Druckverlauf> = z.strictObject({
	vorbruehen: z
		.strictObject({ dauer: z.number(), druck: z.number(), durchfluss: z.number() })
		.nullable(),
	stufen: z.array(z.strictObject({ druck: z.number(), dauer: z.number() })),
	abfall: z.strictObject({ dauer: z.number(), druck: z.number() }).nullable()
});

export const roestdatumSchema = z.iso.date('Das ist kein gültiges Datum.');

export const zeitpunktAusText = z.iso.datetime().transform((text) => new Date(text));

export function jsonAusText<Schema extends z.ZodType>(schema: Schema) {
	return z
		.string()
		.transform((text): unknown => JSON.parse(text))
		.pipe(schema);
}

export function ohneRechenrest(zahl: number, stellen = 12): number {
	return Number(zahl.toPrecision(stellen));
}

export const RECHENREST = 1e-9;

export function aufZehntel(zahl: number): number {
	return Math.round(ohneRechenrest(zahl * 10)) / 10;
}
