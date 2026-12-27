import { z } from 'zod';

export const kurveSchema = z.object({
	titel: z.string().min(1),
	zielmenge: z.number().positive(),
	punkte: z.array(z.tuple([z.number(), z.number()]).rest(z.unknown())).min(1),
	erwartet: z.array(z.looseObject({ art: z.enum(['laeuft', 'fertig', 'weiter', 'keinShot']) })),
	roh: z.array(z.tuple([z.number(), z.string()])).optional()
});
