import { suchen } from './bohnenkatalog';
import { meinGeschmack, traumbohnen } from './geschmack';
import { ueberblick } from './rezeptbuch';
import { lesezeit } from './verlaufsstand';

export type Geschmacksstand = NonNullable<ReturnType<typeof geschmacksstand>>;
export type Geschmacksbohne = Geschmacksstand['bohnen'][number];

export function geschmacksstand(kuerzel: string) {
	const person = ueberblick().find((eine) => eine.kuerzel === kuerzel);
	if (!person?.figur) return null;
	const { bohnen, lieblingsecken, steckbrief } = meinGeschmack({ kuerzel });
	const getraeumte = traumbohnen({ kuerzel });
	const katalog = new Map(suchen().map((karte) => [karte.id, karte]));
	return {
		person: { kuerzel, name: person.name, figur: person.figur },
		bohnen: bohnen.flatMap(({ bohneId, bohne, stelle, kaufurteil }) => {
			const karte = katalog.get(bohneId);
			if (!karte) return [];
			const istTraumbohne = getraeumte.includes(bohneId);
			return { bohneId, bohne, stelle, kaufurteil, karte, istTraumbohne };
		}),
		lieblingsecken,
		steckbrief: steckbrief && {
			ueberschrift: steckbrief.ueberschrift,
			saetze: steckbrief.saetze,
			neuereZeugnisse: steckbrief.neuereZeugnisse
		},
		gelesenUm: lesezeit()
	};
}
