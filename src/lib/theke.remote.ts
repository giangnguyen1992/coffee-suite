import { z } from 'zod';
import { command, query } from '$app/server';
import { getraenkSchema, shotSchema } from '#lib/server/rezeptbuch/index.ts';
import * as theke from '#lib/server/theke/index.ts';
import { istErlaubterWert } from './shotwerte.ts';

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
		rezeptversionId: z.int().optional(),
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

const gesehen = z.object({
	bestellungId: z.int(),
	rezeptversionId: z.int(),
	aenderungId: z.int().nullable(),
	vorschlagId: z.int().nullable(),
	eingemahlen: z.boolean()
});
const mahlgrad = z.number().refine((zahl) => istErlaubterWert('mahlgrad', zahl));

export const mahlgradEintragen = command(
	z.object({ gesehen, mahlgrad }),
	(eingabe): theke.Eintragergebnis => {
		const antwort = theke.mahlgradEintragen({ ...eingabe, jetzt: new Date() });
		const { stand: frischer, ...ergebnis } = antwort;
		stand().set(mitLesezeit(frischer));
		return ergebnis;
	}
);

export const passtSo = command(z.object({ gesehen }), (eingabe): theke.Antwortergebnis => {
	const { stand: frischer, ...ergebnis } = theke.passtSo({ ...eingabe, jetzt: new Date() });
	stand().set(mitLesezeit(frischer));
	return ergebnis;
});

export const mahlgradZurueck = command(z.object({ gesehen }), (eingabe): theke.Rueckergebnis => {
	const antwort = theke.mahlgradZurueck({ ...eingabe, jetzt: new Date() });
	const { stand: frischer, ...ergebnis } = antwort;
	stand().set(mitLesezeit(frischer));
	return ergebnis;
});

export const ohneUebertragen = command(
	z.object({ bestellungId: z.int(), rezeptversionId: z.int() }),
	(gesehen): theke.Weiterergebnis => {
		const antwort = theke.ohneUebertragen({ ...gesehen, jetzt: new Date() });
		const { stand: frischer, ...ergebnis } = antwort;
		stand().set(mitLesezeit(frischer));
		return ergebnis;
	}
);

export const ohneAufzeichnung = command(
	z.object({ bestellungId: z.int() }),
	(gesehen): theke.Verzichtsergebnis => {
		const antwort = theke.ohneAufzeichnung({ ...gesehen, jetzt: new Date() });
		const { stand: frischer, ...ergebnis } = antwort;
		stand().set(mitLesezeit(frischer));
		return ergebnis;
	}
);
