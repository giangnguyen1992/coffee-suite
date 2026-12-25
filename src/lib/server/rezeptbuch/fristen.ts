export const ZUSTAENDE = ['aktiv', 'nachtragen', 'shot', 'gab-keinen', 'verfallen'] as const;
export type Zustand = (typeof ZUSTAENDE)[number];

const FREI_AB = 30 * 60 * 1000;
const ZAEHLT_BIS = 48 * 60 * 60 * 1000;

export function zuAlt(zeitpunkt: Date, jetzt: Date): boolean {
	return zeitpunkt < fristbeginn(jetzt);
}

export function fristbeginn(jetzt: Date): Date {
	return new Date(jetzt.getTime() - ZAEHLT_BIS);
}

export function istBeantwortbar(
	jetzt: Date,
	shot: { zeitpunkt: Date; shotGueltig: boolean; ueberholt: boolean }
): boolean {
	return shot.shotGueltig && !shot.ueberholt && !zuAlt(shot.zeitpunkt, jetzt);
}

export function zustandUm(jetzt: Date, gespeichert: Zustand, angetipptAm: Date): Zustand {
	if (gespeichert !== 'aktiv' && gespeichert !== 'nachtragen') return gespeichert;
	if (zuAlt(angetipptAm, jetzt)) return 'verfallen';
	return freiIn(angetipptAm, jetzt) <= 0 ? 'nachtragen' : gespeichert;
}

export function freiIn(angetipptAm: Date, jetzt: Date): number {
	return FREI_AB - (jetzt.getTime() - angetipptAm.getTime());
}
