import { KAUFURTEILE } from './geschmackssaetze.ts';
import { LAENDER, type ERDTEILE } from './laender.ts';
import type { Kaufurteil } from './server/geschmack/index.ts';
import type { Geschmacksbohne } from './server/geschmacksstand.ts';
import type { Roestgrad } from './server/rezeptbuch/index.ts';

export const AUFBEREITUNGEN = ['gewaschen', 'natural', 'honey', 'anaerob'] as const;

export const EINFAERBUNGEN = [
	{ einfaerbung: 'kaufurteil', name: 'Kaufurteil' },
	{ einfaerbung: 'roestgrad', name: 'Röstgrad' },
	{ einfaerbung: 'aufbereitung', name: 'Aufbereitung' },
	{ einfaerbung: 'erdteil', name: 'Erdteil' }
] as const;

type Erdteil = (typeof ERDTEILE)[number];
export type Einfaerbung = (typeof EINFAERBUNGEN)[number]['einfaerbung'];

export const KAUFURTEILSFARBEN: Record<Kaufurteil, string> = {
	'immer-wieder': 'var(--haupt)',
	'gern-mal': 'light-dark(#ff9d7e, #c65f49)',
	'nicht-nochmal': 'light-dark(#fff6ea, #10144f)'
};
const FARBEN: Record<Einfaerbung, Record<string, string>> = {
	kaufurteil: KAUFURTEILSFARBEN,
	roestgrad: {
		hell: '#f6cd8c',
		mittel: '#c0713c',
		dunkel: '#5b2a1c'
	} satisfies Record<Roestgrad, string>,
	aufbereitung: {
		gewaschen: '#7ed3f2',
		natural: '#ee2f6b',
		honey: '#ffb01f',
		anaerob: '#8a63e8',
		andere: '#2fae72'
	} satisfies Record<(typeof AUFBEREITUNGEN)[number] | 'andere', string>,
	erdteil: {
		Amerika: '#2fae72',
		Afrika: '#ff8a2b',
		'Asien und Pazifik': '#7ed3f2'
	} satisfies Record<Erdteil, string>
};

const erdteile = new Map(LAENDER.map(({ land, erdteil }) => [land, erdteil]));

export function erdteilVon(herkunft: string[]): Erdteil | null {
	const [erster = null, ...weitere] = new Set(herkunft.map((land) => erdteile.get(land)));
	return weitere.length === 0 ? erster : null;
}

export function gruppeVon(
	{ kaufurteil, karte }: Geschmacksbohne,
	einfaerbung: Einfaerbung
): string | null {
	switch (einfaerbung) {
		case 'kaufurteil':
			return kaufurteil;
		case 'roestgrad':
			return karte.roestgrad;
		case 'aufbereitung': {
			const genannte = karte.aufbereitung?.toLowerCase();
			return genannte ? (AUFBEREITUNGEN.find((eine) => eine === genannte) ?? 'andere') : null;
		}
		case 'erdteil':
			return erdteilVon(karte.herkunft);
		default:
			return einfaerbung satisfies never;
	}
}

export function farbeVon(bohne: Geschmacksbohne, einfaerbung: Einfaerbung): string | null {
	return FARBEN[einfaerbung][gruppeVon(bohne, einfaerbung) ?? ''] ?? null;
}

export function legendeZu(bohnen: Geschmacksbohne[], einfaerbung: Einfaerbung) {
	const namen: Record<string, string> = einfaerbung === 'kaufurteil' ? KAUFURTEILE : {};
	return Object.entries(FARBEN[einfaerbung]).flatMap(([gruppe, farbe]) => {
		const anzahl = bohnen.filter((bohne) => gruppeVon(bohne, einfaerbung) === gruppe).length;
		return anzahl > 0 ? { gruppe, name: namen[gruppe] ?? gruppe, farbe, anzahl } : [];
	});
}
