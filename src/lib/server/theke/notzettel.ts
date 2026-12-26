import { z } from 'zod';
import { istErlaubterWert } from '#lib/shotwerte.ts';
import { datenbank } from '../datenbank';
import { getraenkSchema, naechsteVersion, rezeptversion, type Person } from '../rezeptbuch';
import type { OffeneBohne } from './bohnen';
import { bohnenname } from './bohnen';

export type Notzettel = ReturnType<typeof notzettelFuer>;

export function notzettelFuer({ kuerzel, name, figur }: Person) {
	return { kuerzel, name, figur, profile: bestaetigteLesen(kuerzel).map(profilLesen) };
}

export function naechsteVersionen(personen: Person[], offene: OffeneBohne[], jetzt: Date) {
	return personen.flatMap(({ kuerzel }) =>
		offene.flatMap(({ id: bohneId }) =>
			getraenkSchema.options.map((getraenk) => ({
				kuerzel,
				bohneId,
				getraenk,
				nummer: naechsteVersion({ kuerzel, bohneId, getraenk }, jetzt)?.rezeptversion.nummer ?? 1
			}))
		)
	);
}

function bestaetigteLesen(kuerzel: string): number[] {
	return z.array(z.number()).parse(
		datenbank()
			.prepare(
				`SELECT rezeptversion_id
				FROM fellow_profil JOIN person ON person.id = person_id
				WHERE kuerzel = ? AND rezeptversion_id IS NOT NULL
				ORDER BY angetippt_am DESC`
			)
			.pluck()
			.all(kuerzel)
	);
}

function profilLesen(rezeptversionId: number) {
	const bestaetigte = rezeptversion(rezeptversionId);
	const bohne = bestaetigte && bohnenname(bestaetigte.bohneId);
	if (!bestaetigte || !bohne) throw new Error(`Die Rezeptversion ${rezeptversionId} fehlt`);
	const { getraenk, bohneId, nummer, dosis } = bestaetigte;
	const mahlgrad =
		bestaetigte.mahlgrad !== null && istErlaubterWert('mahlgrad', bestaetigte.mahlgrad)
			? bestaetigte.mahlgrad
			: null;
	return { getraenk, bohneId, bohne, nummer, mahlgrad, dosis };
}
