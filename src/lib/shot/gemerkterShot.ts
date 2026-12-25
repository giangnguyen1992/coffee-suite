import { REIHENFOLGE } from '#lib/getraenke.ts';
import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';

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
		return istGemerkterShot(gemerkter) ? gemerkter : undefined;
	} catch {
		return undefined;
	}
}

function istGemerkterShot(wert: unknown): wert is GemerkterShot {
	if (typeof wert !== 'object' || wert === null) return false;
	if (!('shotId' in wert && 'bestellungId' in wert && 'getraenk' in wert)) return false;
	if (!('kuerzel' in wert && 'name' in wert)) return false;
	return (
		[wert.shotId, wert.kuerzel, wert.name].every((text) => typeof text === 'string') &&
		Number.isInteger(wert.bestellungId) &&
		REIHENFOLGE.some((getraenk) => getraenk === wert.getraenk)
	);
}
