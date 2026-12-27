import { entziffern } from '#lib/gesehen.ts';
import { heutigesGetraenk, istGespeichertesGetraenk } from '#lib/getraenke.ts';
import type { GespeichertesGetraenk } from '#lib/server/rezeptbuch/index.ts';
import type { Shotangaben } from '#lib/server/theke/index.ts';
import type { Kurvenpunkt } from './kurve.ts';

export type Werte = {
	ertrag: number;
	laufzeit: number;
	werteVon: 'waage' | 'hand';
	verunglueckt?: true;
};
export type WartenderShot = Werte &
	Pick<
		Shotangaben,
		'bestellungId' | 'rezeptversionId' | 'packungId' | 'mahlgrad' | 'dosis' | 'getraenk'
	> & { shotId: string; kuerzel: string; tropfenUm: number; kurve: Kurvenpunkt[] };

type GespeicherterShot = Omit<WartenderShot, 'getraenk'> & { getraenk: GespeichertesGetraenk };

const ANFANG = 'bohnzo:wartender-shot:';
const HOECHSTENS_MS = 14 * 24 * 60 * 60 * 1000;
const ZAHLEN = [
	'bestellungId',
	'rezeptversionId',
	'packungId',
	'mahlgrad',
	'dosis',
	'ertrag',
	'laufzeit',
	'tropfenUm'
];

let alle = $state.raw<readonly WartenderShot[]>([]);

export const wartende = {
	get alle() {
		return alle;
	},
	neuLesen(): readonly WartenderShot[] {
		alle = lesen();
		return alle;
	},
	behalten(shot: WartenderShot): boolean {
		try {
			localStorage.setItem(ANFANG + shot.shotId, JSON.stringify(shot));
			wartende.neuLesen();
			return true;
		} catch {
			wartende.vergessen(shot.shotId);
			return false;
		}
	},
	vergessen(shotId: string): void {
		try {
			localStorage.removeItem(ANFANG + shotId);
		} catch {
			return;
		}
		wartende.neuLesen();
	}
};

function lesen(): WartenderShot[] {
	try {
		const schluessel = Object.keys(localStorage).filter((name) => name.startsWith(ANFANG));
		const gelesene = schluessel
			.map((name) => entziffern(localStorage.getItem(name)))
			.filter(istGespeicherterShot);
		const zuAlte = gelesene.filter(({ tropfenUm }) => Date.now() - tropfenUm > HOECHSTENS_MS);
		for (const { shotId } of zuAlte) localStorage.removeItem(ANFANG + shotId);
		return gelesene
			.filter((shot) => !zuAlte.includes(shot))
			.map((shot) => ({ ...shot, getraenk: heutigesGetraenk(shot.getraenk) }))
			.sort((einer, anderer) => einer.tropfenUm - anderer.tropfenUm);
	} catch {
		return [];
	}
}

function istGespeicherterShot(wert: unknown): wert is GespeicherterShot {
	if (typeof wert !== 'object' || wert === null) return false;
	const felder = new Map<string, unknown>(Object.entries(wert));
	const kurve = felder.get('kurve');
	return (
		['shotId', 'kuerzel'].every((feld) => typeof felder.get(feld) === 'string') &&
		ZAHLEN.every((feld) => Number.isFinite(felder.get(feld))) &&
		istGespeichertesGetraenk(felder.get('getraenk')) &&
		['waage', 'hand'].some((von) => von === felder.get('werteVon')) &&
		[undefined, true].some((marke) => marke === felder.get('verunglueckt')) &&
		Array.isArray(kurve) &&
		kurve.every(
			(punkt) => Array.isArray(punkt) && punkt.length === 2 && punkt.every(Number.isInteger)
		)
	);
}
