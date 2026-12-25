import { z } from 'zod';
import { command, query } from '$app/server';
import { getraenkSchema, shotSchema } from '#lib/server/rezeptbuch/index.ts';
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

const shotId = z.uuid();
const tropfenVor = z.number().nonnegative();

export const shotBegonnen = command(z.object({ shotId, tropfenVor }), (gemeldeter) =>
	theke.shotBegonnen({ ...gemeldeter, jetzt: new Date() })
);

export const profilpruefung = command(z.object({ shotId }), theke.profilpruefung);

export const shotFertig = command(
	shotSchema
		.pick({
			rezeptversionId: true,
			packungId: true,
			bestellungId: true,
			mahlgrad: true,
			dosis: true,
			ertrag: true,
			laufzeit: true,
			werteVon: true,
			kurve: true
		})
		.extend({ shotId, tropfenVor }),
	async (fertiger): Promise<theke.Shotende> => {
		const { stand: frischer, ...ende } = await theke.shotFertig({ ...fertiger, jetzt: new Date() });
		stand().set(mitLesezeit(frischer));
		return ende;
	}
);

export const shotAbbrechen = command(z.object({ shotId }), (abgebrochener): void => {
	stand().set(mitLesezeit(theke.shotAbbrechen({ ...abgebrochener, jetzt: new Date() })));
});
