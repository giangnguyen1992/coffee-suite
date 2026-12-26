import type { Zahleingabe } from './zahleingabe.ts';

export const DOSIS = { von: 6, bis: 30, schritt: 0.1 } as const;

const { von, bis, schritt } = DOSIS;
const BEISPIEL = 'etwa 18,5';
const RECHENREST = 1e-6;

export function dosisAusText(text: string): Zahleingabe {
	const ziffern = text.trim().replace(',', '.');
	if (!/^\d+(\.\d+)?$/.test(ziffern)) {
		return { fehler: `Eine Zahl von ${von} bis ${bis}, ${BEISPIEL}` };
	}
	const dosis = Number(ziffern);
	if (dosis < von || dosis > bis) return { fehler: `Von ${von} bis ${bis} g` };
	const schritte = dosis / schritt;
	if (Math.abs(schritte - Math.round(schritte)) < RECHENREST) return { zahl: dosis };
	return { fehler: `Höchstens eine Stelle nach dem Komma, ${BEISPIEL}` };
}
