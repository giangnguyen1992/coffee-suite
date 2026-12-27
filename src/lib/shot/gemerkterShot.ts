import { heutigesGetraenk, istGespeichertesGetraenk } from '#lib/getraenke.ts';
import type { GespeichertesGetraenk, Getraenk } from '#lib/server/rezeptbuch/index.ts';

export type GemerkterShot = {
	shotId: string;
	bestellungId: number;
	kuerzel: string;
	name: string;
	getraenk: Getraenk;
};

const SCHLUESSEL = 'bohnzo:laufender-shot';

export function shotMerken(shot: GemerkterShot): void {
	try {
		sessionStorage.setItem(SCHLUESSEL, JSON.stringify(shot));
	} catch {
		return;
	}
}

export function shotVergessen(): void {
	try {
		sessionStorage.removeItem(SCHLUESSEL);
	} catch {
		return;
	}
}

export function gemerktenShotLesen(): GemerkterShot | undefined {
	try {
		const gemerkter: unknown = JSON.parse(sessionStorage.getItem(SCHLUESSEL) ?? 'null');
		if (!istGespeicherterShot(gemerkter)) return undefined;
		return { ...gemerkter, getraenk: heutigesGetraenk(gemerkter.getraenk) };
	} catch {
		return undefined;
	}
}

function istGespeicherterShot(
	wert: unknown
): wert is Omit<GemerkterShot, 'getraenk'> & { getraenk: GespeichertesGetraenk } {
	if (typeof wert !== 'object' || wert === null) return false;
	if (!('shotId' in wert && 'bestellungId' in wert && 'getraenk' in wert)) return false;
	if (!('kuerzel' in wert && 'name' in wert)) return false;
	return (
		[wert.shotId, wert.kuerzel, wert.name].every((text) => typeof text === 'string') &&
		Number.isInteger(wert.bestellungId) &&
		istGespeichertesGetraenk(wert.getraenk)
	);
}
