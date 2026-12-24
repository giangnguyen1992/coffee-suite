export const ZUSTAENDE = ['aktiv', 'nachtragen', 'shot', 'gab-keinen', 'verfallen'] as const;
export type Zustand = (typeof ZUSTAENDE)[number];

const FREI_AB = 30 * 60 * 1000;
const ZAEHLT_BIS = 48 * 60 * 60 * 1000;

export function zuAlt(zeitpunkt: Date, jetzt: Date): boolean {
	return jetzt.getTime() - zeitpunkt.getTime() > ZAEHLT_BIS;
}

export function zustandUm(jetzt: Date, gespeichert: Zustand, angetipptAm: Date): Zustand {
	if (gespeichert !== 'aktiv' && gespeichert !== 'nachtragen') return gespeichert;
	if (zuAlt(angetipptAm, jetzt)) return 'verfallen';
	return jetzt.getTime() - angetipptAm.getTime() >= FREI_AB ? 'nachtragen' : gespeichert;
}
