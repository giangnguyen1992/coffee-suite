import { bleibtAussenVor, eintraegeLesen, GUELTIG } from '../rezeptbuch';
import type { Bag, ReviewKey } from './review';

const SHOTS_BEFORE_EMPTY = 5;

export function validShots(key: ReviewKey) {
	return possibleShots(key).filter(({ id }) => !bleibtAussenVor(id));
}

export function hasValidShots(key: ReviewKey, minimum: number): boolean {
	let counted = 0;
	return possibleShots(key).some(({ id }) => !bleibtAussenVor(id) && ++counted >= minimum);
}

export function mayAnswer(key: ReviewKey, { emptyAt }: Bag, hasAnswered: boolean): boolean {
	return hasAnswered || hasValidShots(key, emptyAt ? 1 : SHOTS_BEFORE_EMPTY);
}

function possibleShots({ initial, bagId }: ReviewKey) {
	return eintraegeLesen(`packung_id = ? AND kuerzel = ? AND ${GUELTIG}`, bagId, initial);
}
