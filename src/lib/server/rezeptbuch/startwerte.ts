import type { Druckverlauf, GespeichertesGetraenk, Roestgrad } from './werte';

export type Art = 'milch' | 'espresso';

export function artVon(getraenk: GespeichertesGetraenk): Art {
	return getraenk === 'espresso' ? 'espresso' : 'milch';
}

const VORBRUEHEN = { dauer: 5, druck: 3, durchfluss: 4.5 };

const JE_ROESTGRAD: Record<
	Roestgrad,
	{ temperatur: number; verhaeltnis: Record<Art, number>; druckverlauf: Druckverlauf }
> = {
	hell: {
		temperatur: 94,
		verhaeltnis: { milch: 2, espresso: 2.5 },
		druckverlauf: {
			vorbruehen: VORBRUEHEN,
			stufen: [{ druck: 9, dauer: 20 }],
			abfall: { dauer: 5, druck: 3 }
		}
	},
	mittel: {
		temperatur: 92,
		verhaeltnis: { milch: 1.8, espresso: 2 },
		druckverlauf: { vorbruehen: VORBRUEHEN, stufen: [{ druck: 9, dauer: 25 }], abfall: null }
	},
	dunkel: {
		temperatur: 90,
		verhaeltnis: { milch: 1.5, espresso: 2 },
		druckverlauf: { vorbruehen: null, stufen: [{ druck: 8, dauer: 27 }], abfall: null }
	}
};

export function startwerte(roestgrad: Roestgrad, art: Art) {
	const { temperatur, verhaeltnis, druckverlauf } = JE_ROESTGRAD[roestgrad];
	return { dosis: 18, verhaeltnis: verhaeltnis[art], temperatur, druckverlauf };
}
