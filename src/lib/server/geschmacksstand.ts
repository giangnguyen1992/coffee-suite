import { search } from './beanCatalog';
import { ueberblick } from './rezeptbuch';
import { dreamBeans, myTaste } from './taste';
import { lesezeit } from './verlaufsstand';

export type Geschmacksstand = NonNullable<ReturnType<typeof geschmacksstand>>;
export type Geschmacksbohne = Geschmacksstand['bohnen'][number];

export function geschmacksstand(kuerzel: string) {
	const person = ueberblick().find((eine) => eine.kuerzel === kuerzel);
	if (!person?.figur) return null;
	const { beans, favoriteCorners, tastePortrait } = myTaste({ initial: kuerzel });
	const getraeumte = dreamBeans({ initial: kuerzel });
	const katalog = new Map(search().map((karte) => [karte.id, karte]));
	return {
		person: { kuerzel, name: person.name, figur: person.figur },
		bohnen: beans.flatMap(
			({ beanId: bohneId, bean: bohne, position: stelle, rebuyVerdict: kaufurteil }) => {
				const karte = katalog.get(bohneId);
				if (!karte) return [];
				const istTraumbohne = getraeumte.includes(bohneId);
				return { bohneId, bohne, stelle, kaufurteil, karte, istTraumbohne };
			}
		),
		lieblingsecken: favoriteCorners,
		steckbrief: tastePortrait && {
			ueberschrift: tastePortrait.headline,
			saetze: tastePortrait.sentences,
			neuereZeugnisse: tastePortrait.newerReviews
		},
		gelesenUm: lesezeit()
	};
}
