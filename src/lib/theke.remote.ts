import { z } from 'zod';
import { command, query } from '$app/server';
import { mitNachfragen, vorgemerkt } from '#lib/server/nachfrage.ts';
import { getraenkSchema, shotAendern } from '#lib/server/rezeptbuch/index.ts';
import { aufIstAktivEintragen } from '#lib/server/rezeptstand.ts';
import * as theke from '#lib/server/theke/index.ts';
import { istErlaubterWert } from './shotwerte.ts';

const mitLesezeit = (stand: theke.Stand) => mitNachfragen(stand, new Date());

export const stand = query(() => mitLesezeit(theke.stand(new Date())));

export const antippen = command(
	z.object({
		kuerzel: z.string(),
		getraenk: getraenkSchema,
		bohneId: z.int(),
		rezeptversionId: z.int().optional(),
		uebernehmen: z.int().optional()
	}),
	async (tipp): Promise<theke.Tippergebnis | { ergebnis: 'nachfrage'; shotId: string }> => {
		const jetzt = new Date();
		let { rezeptversionId } = tipp;
		if (rezeptversionId === undefined) {
			const naechstes = vorgemerkt(tipp, jetzt);
			if (naechstes.art === 'duell') {
				stand().set(mitLesezeit(theke.stand(jetzt)));
				return { ergebnis: 'nachfrage', shotId: naechstes.shotId };
			}
			({ rezeptversionId } = naechstes);
		}
		const antwort = await theke.antippen({ ...tipp, rezeptversionId, jetzt });
		const { stand: frischer, ...ergebnis } = antwort;
		stand().set(mitLesezeit(frischer));
		return ergebnis;
	}
);

const { shotId, tropfenVor } = theke.shotmeldungSchema.shape;

export const shotBegonnen = command(z.object({ shotId, tropfenVor }), (gemeldeter) =>
	theke.shotBegonnen({ ...gemeldeter, jetzt: new Date() })
);

export const profilpruefung = command(z.object({ shotId }), theke.profilpruefung);

export const shotFertig = command(
	theke.shotmeldungSchema.extend({ verunglueckt: z.literal(true).optional() }),
	async ({ verunglueckt, ...fertiger }): Promise<theke.Shotende> => {
		const jetzt = new Date();
		const { stand: gespeicherter, ...ende } = await theke.shotFertig({ ...fertiger, jetzt });
		const wirdMarkiert = verunglueckt && ende.ergebnis === 'gespeichert';
		if (wirdMarkiert) shotAendern({ id: fertiger.shotId, verunglueckt, jetzt });
		stand().set(mitLesezeit(wirdMarkiert ? theke.stand(jetzt) : gespeicherter));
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
		const antwort = aufIstAktivEintragen(eingabe, new Date());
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
