import type { Ereignis } from '#lib/waage/erkennung.ts';

export type Abschnitt = {
	ab: number;
	nullpunkt: number;
	bisher: number;
	bisherBis: number;
};

export type Shotstand = { beginn: number; um: number; abschnitte: [...Abschnitt[], Abschnitt] } & (
	| { art: 'laeuft' | 'zuWenig' | 'keinShot' }
	| { art: 'fertig'; ertrag: number; laufzeit: number }
);

export type FertigerShot = Extract<Shotstand, { art: 'fertig' }>;

export function shotVerfolgen(ereignisse: readonly Ereignis[]): Shotstand | undefined {
	return ereignisse.reduce(weiterverfolgen, undefined);
}

export function letzterFertiger(ereignisse: readonly Ereignis[]): FertigerShot | undefined {
	return ereignisse
		.map((_, stelle) => shotVerfolgen(ereignisse.slice(0, stelle + 1)))
		.findLast((stand) => stand?.art === 'fertig');
}

function weiterverfolgen(stand: Shotstand | undefined, ereignis: Ereignis): Shotstand | undefined {
	switch (ereignis.art) {
		case 'laeuft':
			return beginnen(stand, ereignis);
		case 'weiter':
			return stand && fortsetzen(stand, ereignis.um);
		case 'fertig':
			return stand?.art === 'laeuft' ? abschliessen(stand, ereignis) : stand;
		case 'keinShot':
			return stand?.art === 'laeuft' ? abbrechen(stand, ereignis) : stand;
		default:
			return ereignis satisfies never;
	}
}

function beginnen(
	stand: Shotstand | undefined,
	{ um, beginn, nullpunkt }: Extract<Ereignis, { art: 'laeuft' }>
): Shotstand {
	if (stand?.art !== 'fertig') {
		const abschnitt = { ab: beginn, nullpunkt, bisher: 0, bisherBis: beginn };
		return { art: 'laeuft', beginn, um, abschnitte: [abschnitt] };
	}
	const bisherBis = stand.beginn + stand.laufzeit * 1000;
	const abschnitt = { ab: beginn, nullpunkt, bisher: stand.ertrag, bisherBis };
	return { ...stand, art: 'laeuft', um, abschnitte: [...stand.abschnitte, abschnitt] };
}

function fortsetzen(stand: Shotstand, ab: number): Shotstand {
	const letzter = letzterAbschnitt(stand);
	return {
		beginn: stand.beginn,
		art: 'laeuft',
		um: ab,
		abschnitte: [...stand.abschnitte, { ...letzter, ab }]
	};
}

function abschliessen(
	stand: Shotstand,
	{ um, ertrag, ende }: Pick<Extract<Ereignis, { art: 'fertig' }>, 'um' | 'ertrag' | 'ende'>
): FertigerShot {
	const { beginn, abschnitte } = stand;
	return {
		art: 'fertig',
		um,
		beginn,
		abschnitte,
		ertrag: Math.round((letzterAbschnitt(stand).bisher + ertrag) * 10) / 10,
		laufzeit: Math.round((ende - beginn) / 100) / 10
	};
}

function abbrechen(
	stand: Shotstand,
	{ um, grund }: Extract<Ereignis, { art: 'keinShot' }>
): Shotstand {
	const { bisher, bisherBis } = letzterAbschnitt(stand);
	if (bisher > 0) return abschliessen(stand, { um, ertrag: 0, ende: bisherBis });
	return { ...stand, um, art: grund === 'zuWenig' ? 'zuWenig' : 'keinShot' };
}

function letzterAbschnitt({ abschnitte }: Shotstand): Abschnitt {
	return abschnitte.at(-1) ?? abschnitte[0];
}
