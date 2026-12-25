import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';

export const GETRAENKE: Record<Getraenk, string> = {
	'flat-white': 'Flat White',
	cappuccino: 'Cappuccino',
	latte: 'Latte',
	espresso: 'Espresso'
};

export const REIHENFOLGE: Getraenk[] = ['flat-white', 'cappuccino', 'latte', 'espresso'];
