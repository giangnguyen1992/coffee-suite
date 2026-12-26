import { bleibtAussenVor, eintraegeLesen, GUELTIG } from '../rezeptbuch';
import type { Packung, Zeugnis, Zeugniswahl } from './zeugnis';

const SHOTS_VOR_DEM_LEERWERDEN = 5;

export function gueltigeShots(wahl: Zeugniswahl) {
	return moeglicheShots(wahl).filter(({ id }) => !bleibtAussenVor(id));
}

export function hatGueltigeShots(wahl: Zeugniswahl, mindestens: number): boolean {
	let gezaehlte = 0;
	return moeglicheShots(wahl).some(({ id }) => !bleibtAussenVor(id) && ++gezaehlte >= mindestens);
}

export function darfAntworten(
	wahl: Zeugniswahl,
	{ leerAm }: Packung,
	zeugnis: Zeugnis | null
): boolean {
	const hatGeantwortet = zeugnis !== null && (zeugnis.stelle ?? zeugnis.kaufurteil) !== null;
	return hatGeantwortet || hatGueltigeShots(wahl, leerAm ? 1 : SHOTS_VOR_DEM_LEERWERDEN);
}

function moeglicheShots({ kuerzel, packungId }: Zeugniswahl) {
	return eintraegeLesen(`packung_id = ? AND kuerzel = ? AND ${GUELTIG}`, packungId, kuerzel);
}
