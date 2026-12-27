import { z } from 'zod';
import { istErlaubterWert } from '#lib/shotwerte.ts';
import { datenbank } from '../datenbank';
import { getraenkSchema, naechsteVersion, rezeptversion, type Person } from '../rezeptbuch';
import type { OffeneBohne } from './bohnen';
import { bohnenname } from './bohnen';

const bestaetigte = z.array(
	z.object({ rezeptversionId: z.number(), getraenk: getraenkSchema, titel: z.string() })
);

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

function bestaetigteLesen(kuerzel: string) {
	return bestaetigte.parse(
		datenbank()
			.prepare(
				`SELECT rezeptversion_id AS rezeptversionId, getraenk, titel
				FROM fellow_profil JOIN person ON person.id = person_id
				WHERE kuerzel = ? AND rezeptversion_id IS NOT NULL AND titel IS NOT NULL
				ORDER BY angetippt_am DESC`
			)
			.all(kuerzel)
	);
}

function profilLesen({
	rezeptversionId,
	getraenk,
	titel
}: ReturnType<typeof bestaetigteLesen>[number]) {
	const liegende = rezeptversion(rezeptversionId);
	const bohne = liegende && bohnenname(liegende.bohneId);
	if (!liegende || !bohne) throw new Error(`Die Rezeptversion ${rezeptversionId} fehlt`);
	const { bohneId, nummer, dosis } = liegende;
	const mahlgrad =
		liegende.mahlgrad !== null && istErlaubterWert('mahlgrad', liegende.mahlgrad)
			? liegende.mahlgrad
			: null;
	return { getraenk, titel, bohneId, bohne, nummer, mahlgrad, dosis };
}
