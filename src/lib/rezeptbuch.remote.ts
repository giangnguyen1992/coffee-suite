import { z } from 'zod';
import { command, query } from '$app/server';
import * as rezeptbuch from '#lib/server/rezeptbuch/index.ts';

const standLesen = () => ({
	personen: rezeptbuch.ueberblick(),
	gelesenUm: performance.timeOrigin + performance.now()
});

export const ueberblick = query(standLesen);

export const figurWaehlen = command(
	z.object({ kuerzel: z.string(), figur: rezeptbuch.figurSchema }),
	({ kuerzel, figur }) => {
		const urteil = rezeptbuch.figurWaehlen(kuerzel, figur);
		ueberblick().set(standLesen());
		return urteil;
	}
);
