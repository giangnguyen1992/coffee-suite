import { z } from 'zod';

export const BEGRUENDUNG_HOECHSTENS = 300;

export const begruendungSchema = z.string().trim().min(1);

export function istZuLang(begruendung: string): boolean {
	return begruendung.length > BEGRUENDUNG_HOECHSTENS;
}
