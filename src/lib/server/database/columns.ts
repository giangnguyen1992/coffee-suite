import { z } from 'zod';

export const quelleSchema = z.enum(['app', 'claude']);
export type Quelle = z.infer<typeof quelleSchema>;

export const jaNein = z.literal([0, 1]).transform(Boolean);

export const zeitpunktAusText = z.iso.datetime().transform((text) => new Date(text));

export function jsonAusText<Schema extends z.ZodType>(schema: Schema) {
	return z
		.string()
		.transform((text): unknown => JSON.parse(text))
		.pipe(schema);
}
