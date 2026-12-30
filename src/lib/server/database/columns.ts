import { z } from 'zod';

export const sourceSchema = z.enum(['app', 'claude']);
export type Source = z.infer<typeof sourceSchema>;

export const yesNo = z.literal([0, 1]).transform(Boolean);

export const timestampFromText = z.iso.datetime().transform((text) => new Date(text));

export function jsonFromText<Schema extends z.ZodType>(schema: Schema) {
	return z
		.string()
		.transform((text): unknown => JSON.parse(text))
		.pipe(schema);
}
