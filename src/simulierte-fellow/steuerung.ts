import { z } from 'zod';

export const SCHALTER = ['nicht-erreichbar', 'login-ungueltig', 'synced-bleibt-false'] as const;
export const PROFILEREIGNISSE = [
	'am-display-waehlen',
	'fellow-app-aendern',
	'fellow-app-loeschen'
] as const;

export const steuerungsbefehlSchema = z.union([
	z.strictObject({ schalter: z.enum(SCHALTER), an: z.boolean() }),
	z.strictObject({ ereignis: z.literal('token-ablaufen') }),
	z.strictObject({ ereignis: z.enum(PROFILEREIGNISSE), profilId: z.string().min(1) })
]);

export const steuerungsstandSchema = z.object({
	schalter: z.record(z.enum(SCHALTER), z.boolean()),
	profile: z.array(
		z.object({
			id: z.string(),
			name: z.string(),
			notizen: z.string().nullable(),
			dosis: z.number(),
			synced: z.boolean().optional(),
			aktiv: z.boolean(),
			aenderbar: z.boolean()
		})
	)
});

export type Schalter = (typeof SCHALTER)[number];
export type Profilereignis = (typeof PROFILEREIGNISSE)[number];
export type Steuerungsbefehl = z.infer<typeof steuerungsbefehlSchema>;
export type Steuerungsstand = z.infer<typeof steuerungsstandSchema>;
