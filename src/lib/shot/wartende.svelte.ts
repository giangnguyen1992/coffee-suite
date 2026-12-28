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
const ABLEHNUNGSGRUENDE = ['ungueltig', 'ohne-bestellung', 'abgeloest', 'fremd'] as const;
export type Ablehnungsgrund = (typeof ABLEHNUNGSGRUENDE)[number];
export type WartenderShot = Werte &
	Pick<
		Shotangaben,
		'bestellungId' | 'rezeptversionId' | 'packungId' | 'mahlgrad' | 'dosis' | 'getraenk'
	> & {
		shotId: string;
		kuerzel: string;
		tropfenUm: number;
		kurve: Kurvenpunkt[];
		abgelehnt?: Ablehnungsgrund;
	};
export type AbgelehnterShot = WartenderShot & { abgelehnt: Ablehnungsgrund };

type GespeicherterShot = Omit<WartenderShot, 'getraenk'> & { getraenk: GespeichertesGetraenk };

const ANFANG = 'bohnzo:wartender-shot:';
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
let abgelehnte = $state.raw<readonly AbgelehnterShot[]>([]);

export const wartende = {
	get alle() {
		return alle;
	},
	get abgelehnte() {
		return abgelehnte;
	},
	neuLesen(): readonly WartenderShot[] {
		const gelesene = lesen();
		alle = gelesene.filter((shot) => !istAbgelehnt(shot));
		abgelehnte = gelesene.filter(istAbgelehnt);
		return alle;
	},
	liegtNochDa(shotId: string): boolean {
		return [...wartende.neuLesen(), ...abgelehnte].some((shot) => shot.shotId === shotId);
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
	ablehnen(shotId: string, abgelehnt: Ablehnungsgrund): boolean {
		const shot = lesen().find((liegender) => liegender.shotId === shotId);
		if (!shot) return false;
		try {
			localStorage.setItem(ANFANG + shotId, JSON.stringify({ ...shot, abgelehnt }));
		} catch {
			return false;
		}
		wartende.neuLesen();
		return !istAbgelehnt(shot);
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
		return schluessel
			.map((name) => entziffern(localStorage.getItem(name)))
			.filter(istGespeicherterShot)
			.map((shot) => ({ ...shot, getraenk: heutigesGetraenk(shot.getraenk) }))
			.sort((einer, anderer) => einer.tropfenUm - anderer.tropfenUm);
	} catch {
		return [];
	}
}

function istAbgelehnt(shot: WartenderShot): shot is AbgelehnterShot {
	return shot.abgelehnt !== undefined;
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
		[undefined, ...ABLEHNUNGSGRUENDE].some((grund) => grund === felder.get('abgelehnt')) &&
		Array.isArray(kurve) &&
		kurve.every(
			(punkt) => Array.isArray(punkt) && punkt.length === 2 && punkt.every(Number.isInteger)
		)
	);
}
