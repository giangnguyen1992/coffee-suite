import { z } from 'zod';
import { command } from '$app/server';
import * as rezeptbuch from '#lib/server/rezeptbuch/index.ts';
import { stand } from './theke.remote.ts';

export const figurWaehlen = command(
	z.object({ kuerzel: z.string(), figur: rezeptbuch.figurSchema }),
	({ kuerzel, figur }) => {
		const urteil = rezeptbuch.figurWaehlen(kuerzel, figur);
		void stand().refresh();
		return urteil;
	}
);
