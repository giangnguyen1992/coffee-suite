import { LAENDER } from '#lib/laender.ts';
import { karte, suchen } from './suchen';
import gezeichnete from './umrisse.json';

const umrisse: Partial<Record<string, string>> = gezeichnete;
const RANG = { offen: 0, 'im-schrank': 1, getrunken: 2 };

export type Platz = ReturnType<typeof album>[number];

export function album() {
	const alle = suchen().sort((a, b) => RANG[a.zustand] - RANG[b.zustand]);
	return LAENDER.map(({ land, erdteil }) => ({
		land,
		erdteil,
		umriss: umrisse[land] ?? null,
		bohnen: alle.filter(({ herkunft }) => herkunft.includes(land))
	})).filter(({ erdteil, bohnen }) => erdteil !== null || bohnen.length > 0);
}

export type Kartenstand = ReturnType<typeof kartenstand>;

export function kartenstand(id: number) {
	const bohne = karte(id);
	const plaetze = album();
	return {
		bohne,
		laender: plaetze
			.filter(({ land }) => bohne?.herkunft.includes(land))
			.map(({ land, umriss }) => ({ land, umriss })),
		gesammelte: plaetze.filter(({ bohnen }) => bohnen.length > 0).map(({ land }) => land),
		plaetze: plaetze.length
	};
}
