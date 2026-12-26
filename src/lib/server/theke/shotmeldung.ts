import { z } from 'zod';
import { shotSchema } from '../rezeptbuch';

export type Shotmeldung = z.infer<typeof shotmeldungSchema>;

export const shotmeldungSchema = shotSchema
	.pick({
		rezeptversionId: true,
		packungId: true,
		bestellungId: true,
		mahlgrad: true,
		dosis: true,
		ertrag: true,
		laufzeit: true,
		werteVon: true,
		kurve: true,
		verunglueckt: true
	})
	.extend({ shotId: z.uuid(), tropfenVor: z.number().nonnegative() });
