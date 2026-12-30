import { LAENDER } from '#lib/laender.ts';
import drawn from './outlines.json';
import { card, search, type FoundBean } from './search';

const outlines: Partial<Record<string, string>> = drawn;
const RANK = { open: 0, unopened: 1, finished: 2 };

export type AlbumSlot = ReturnType<typeof album>[number];

export function album() {
	return coffeeCountries(openFirst()).map(({ country, countryGroup, beans }) => ({
		country,
		countryGroup,
		outline: outlines[country] ?? null,
		beans
	}));
}

export function openFirst(): FoundBean[] {
	return search().sort((a, b) => RANK[a.state] - RANK[b.state]);
}

export function coffeeCountries(all: FoundBean[]) {
	return LAENDER.map(({ land: country, erdteil: countryGroup }) => ({
		country,
		countryGroup,
		beans: all.filter(({ origin }) => origin.includes(country))
	})).filter(({ countryGroup, beans }) => countryGroup !== null || beans.length > 0);
}

export type CardSnapshot = ReturnType<typeof cardSnapshot>;

export function cardSnapshot(id: number) {
	const bean = card(id);
	const slots = album();
	return {
		bean,
		countries: slots
			.filter(({ country }) => bean?.origin.includes(country))
			.map(({ country, outline }) => ({ country, outline })),
		collected: slots.filter(({ beans }) => beans.length > 0).map(({ country }) => country)
	};
}
