import type { Pruefergebnis } from './pruefung';
import type { Shotbeginn } from './shot';

type Gemeldeter = {
	antwort: Shotbeginn;
	pruefung?: Promise<Pruefergebnis>;
};

const GILT_MS = 2 * 60 * 1000;

const gemeldete = new Map<string, Gemeldeter>();
let laufender: { shotId: string; gemeldetUm: Date } | undefined;

export function gemeldeterShot(shotId: string): Gemeldeter | undefined {
	return gemeldete.get(shotId);
}

export function istLaufender(shotId: string): boolean {
	return laufender?.shotId === shotId;
}

export function laeuftFuer(bestellungId: number, jetzt: Date): boolean {
	if (!laufender || !laufenderShot(jetzt)) return false;
	const antwort = gemeldete.get(laufender.shotId)?.antwort;
	return antwort?.ergebnis === 'laeuft' && antwort.angaben.bestellungId === bestellungId;
}

export function shotAnlegen(shotId: string, neuer: Gemeldeter, jetzt: Date): void {
	laufendenShotBeenden();
	gemeldete.set(shotId, neuer);
	laufender = { shotId, gemeldetUm: jetzt };
}

export function laeuftNoch(shotId: string, jetzt: Date): void {
	if (istLaufender(shotId)) laufender = { shotId, gemeldetUm: jetzt };
}

export function shotBeenden(shotId: string): void {
	const { pruefung } = gemeldete.get(shotId) ?? {};
	gemeldete.set(shotId, { antwort: { ergebnis: 'beendet' }, pruefung });
	if (istLaufender(shotId)) laufender = undefined;
}

export function laufendenShotBeenden(): void {
	if (laufender) shotBeenden(laufender.shotId);
}

export function laufenderShot(jetzt: Date): { giltNoch: number } | null {
	if (!laufender) return null;
	const giltNoch = GILT_MS - (jetzt.getTime() - laufender.gemeldetUm.getTime());
	return giltNoch > 0 ? { giltNoch } : null;
}
