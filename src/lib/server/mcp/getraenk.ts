import { z } from 'zod';
import { istGespeichertesGetraenk } from '#lib/getraenke.ts';
import { getraenkSchema } from '../rezeptbuch';

const ABSAGE = 'Flat White, Cappuccino und Latte sind jetzt ein Getränk. Nimm milchgetraenk.';

export const getraenkAngabe = z.enum(getraenkSchema.options, {
	error: ({ input }) => (istGespeichertesGetraenk(input) ? ABSAGE : undefined)
});
