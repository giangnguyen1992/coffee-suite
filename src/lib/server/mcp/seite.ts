import { z } from 'zod';
import { HOECHSTENS_ZEICHEN } from './lesend';

export const abSchema = z
	.int()
	.min(0)
	.default(0)
	.describe('Wie viele Einträge übersprungen werden, aus weitere.ab der vorigen Antwort');

type Weitere = { anzahl: number; ab: number } | null;

export function seiteFuellen<Eintrag>(
	{
		eintraege,
		ab,
		lesen
	}: { eintraege: Eintrag[]; ab: number; lesen: (eintrag: Eintrag) => object },
	antworten: (zeilen: object[], weitere: Weitere, gezeigte: Eintrag[]) => object
): object {
	const uebrige = eintraege.slice(ab);
	const zeilen = hoechstensLesen(uebrige, lesen);
	const mit = (anzahl: number) => {
		const uebrig = uebrige.length - anzahl;
		const weitere = uebrig > 0 ? { anzahl: uebrig, ab: ab + anzahl } : null;
		return antworten(zeilen.slice(0, anzahl), weitere, uebrige.slice(0, anzahl));
	};
	let passend = Math.min(1, zeilen.length);
	let zuViele = zeilen.length + 1;
	while (zuViele - passend > 1) {
		const mitte = (passend + zuViele) >> 1;
		if (JSON.stringify(mit(mitte)).length <= HOECHSTENS_ZEICHEN) passend = mitte;
		else zuViele = mitte;
	}
	return mit(passend);
}

function hoechstensLesen<Eintrag>(eintraege: Eintrag[], lesen: (eintrag: Eintrag) => object) {
	const zeilen: object[] = [];
	let zeichen = 0;
	for (const eintrag of eintraege) {
		if (zeichen > HOECHSTENS_ZEICHEN) break;
		const zeile = lesen(eintrag);
		zeichen += JSON.stringify(zeile).length;
		zeilen.push(zeile);
	}
	return zeilen;
}

export function ohneLeeres(angaben: object): object {
	return Object.fromEntries(
		Object.entries(angaben).filter(([, wert]) => wert !== null && wert !== false)
	);
}
