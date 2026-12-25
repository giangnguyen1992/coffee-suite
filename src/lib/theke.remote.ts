import { z } from 'zod';
import { command, query } from '$app/server';
import { getraenkSchema } from '#lib/server/rezeptbuch/index.ts';
import * as theke from '#lib/server/theke/index.ts';

const mitLesezeit = (stand: theke.Stand) => ({
	...stand,
	gelesenUm: performance.timeOrigin + performance.now()
});

export const stand = query(() => mitLesezeit(theke.stand(new Date())));

export const antippen = command(
	z.object({
		kuerzel: z.string(),
		getraenk: getraenkSchema,
		bohneId: z.int(),
		uebernehmen: z.int().optional()
	}),
	async (tipp): Promise<theke.Tippergebnis> => {
		const { stand: frischer, ...ergebnis } = await theke.antippen({ ...tipp, jetzt: new Date() });
		stand().set(mitLesezeit(frischer));
		return ergebnis;
	}
);
