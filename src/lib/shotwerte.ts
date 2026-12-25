export const SHOTWERTE = {
	ertrag: { von: 0.1, bis: 200, schritt: 0.1 },
	laufzeit: { von: 0.1, bis: 300, schritt: 0.1 },
	sekundenDisplay: { von: 0.1, bis: 300, schritt: 0.1 },
	mahlgrad: { von: 0, bis: 100, schritt: 0.5 }
} as const;

export type Shotwert = keyof typeof SHOTWERTE;

const RECHENREST = 1e-6;

export function istErlaubterWert(feld: Shotwert, zahl: number): boolean {
	const { von, bis, schritt } = SHOTWERTE[feld];
	const schritte = zahl / schritt;
	return zahl >= von && zahl <= bis && Math.abs(schritte - Math.round(schritte)) < RECHENREST;
}
