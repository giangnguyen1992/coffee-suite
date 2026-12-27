import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { command, query } from '$app/server';
import { DOSIS } from '#lib/dosiseingabe.ts';
import { getraenkSchema } from '#lib/server/rezeptbuch/index.ts';
import { claudesTippProbieren as probieren } from '#lib/server/nachfrage.ts';
import * as rezeptstand from '#lib/server/rezeptstand.ts';
import { istErlaubterWert } from './shotwerte.ts';
import { stand } from './theke.remote.ts';

const wahl = z.object({ kuerzel: z.string(), bohneId: z.int(), getraenk: getraenkSchema });
const muehle = z.object({
	packungId: z.int(),
	aenderungId: z.int().nullable(),
	vorschlagId: z.int().nullable(),
	eingemahlen: z.boolean()
});
const dosis = z.number().min(DOSIS.von).max(DOSIS.bis).multipleOf(DOSIS.schritt);
const mahlgrad = z.number().refine((zahl) => istErlaubterWert('mahlgrad', zahl));

export const rezeptseite = query(
	wahl.partial({ bohneId: true }),
	(gesucht) => rezeptstand.rezeptseite(gesucht, new Date()) ?? error(404)
);

export const versionsseite = query(
	z.int(),
	(id) => rezeptstand.versionsseite(id, new Date()) ?? error(404)
);

export const dosisAendern = command(wahl.extend({ rezeptversionId: z.int(), dosis }), (eingabe) =>
	geaendert(eingabe, rezeptstand.dosisAendern(eingabe, new Date()))
);

export const mahlgradAendern = command(
	wahl.extend({ rezeptversionId: z.int(), muehle, mahlgrad }),
	(eingabe) => geaendert(eingabe, rezeptstand.mahlgradAendern(eingabe, new Date()))
);

export const tippProbieren = command(wahl.extend({ kennung: z.string() }), (eingabe) =>
	geaendert(eingabe, rezeptstand.tippProbieren(eingabe, new Date()))
);

export const claudesTippProbieren = command(wahl.extend({ kennung: z.string() }), (eingabe) =>
	geaendert(eingabe, probieren(eingabe, new Date()))
);

export const zurBestenMachen = command(z.int(), (rezeptversionId) => {
	const ergebnis = rezeptstand.zurBestenMachen(rezeptversionId, new Date());
	void stand().refresh();
	void versionsseite(rezeptversionId).refresh();
	return ergebnis;
});

function geaendert<Ergebnis>(
	{ kuerzel, bohneId, getraenk }: rezeptstand.Rezeptwahl,
	ergebnis: Ergebnis
): Ergebnis {
	void stand().refresh();
	void rezeptseite({ kuerzel, bohneId, getraenk }).refresh();
	return ergebnis;
}
