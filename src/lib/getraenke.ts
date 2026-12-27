import type { GespeichertesGetraenk, Getraenk } from '#lib/server/rezeptbuch/index.ts';

export const GETRAENKE: Record<Getraenk, string> = {
	milchgetraenk: 'Milchgetränk',
	espresso: 'Espresso'
};

export const GEZOGEN_ALS: Record<GespeichertesGetraenk, string> = {
	...GETRAENKE,
	'flat-white': 'Flat White',
	cappuccino: 'Cappuccino',
	latte: 'Latte'
};

export const BEUGUNG: Record<
	Getraenk,
	{ welches: string; das: string; deinen: string; es: string; ihn: string; bestes: string }
> = {
	milchgetraenk: {
		welches: 'Welches',
		das: 'das',
		deinen: 'dein',
		es: 'es',
		ihn: 'es',
		bestes: 'Bestes'
	},
	espresso: {
		welches: 'Welcher',
		das: 'den',
		deinen: 'deinen',
		es: 'er',
		ihn: 'ihn',
		bestes: 'Bester'
	}
};

const AM_DISPLAY: Record<Getraenk, string> = {
	milchgetraenk: 'Milchgetraenk',
	espresso: 'Espresso'
};

export const REIHENFOLGE: Getraenk[] = ['milchgetraenk', 'espresso'];

export function profiltitel(kuerzel: string, getraenk: Getraenk): string {
	return `${kuerzel} ${AM_DISPLAY[getraenk]}`;
}

export function istGespeichertesGetraenk(wert: unknown): wert is GespeichertesGetraenk {
	return typeof wert === 'string' && Object.hasOwn(GEZOGEN_ALS, wert);
}

export function getraenkAus(text: string | null): Getraenk | undefined {
	return istGespeichertesGetraenk(text) ? heutigesGetraenk(text) : undefined;
}

export function heutigesGetraenk(getraenk: GespeichertesGetraenk): Getraenk {
	return getraenk === 'espresso' ? 'espresso' : 'milchgetraenk';
}
