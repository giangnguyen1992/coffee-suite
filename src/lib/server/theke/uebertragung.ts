import type { Aufspielergebnis } from '../maschine';
import type { Bestellung } from '../rezeptbuch';

type Ausgang = 'ungewiss' | Exclude<Aufspielergebnis['ergebnis'], 'shot-laeuft'>;
export type Uebertragung = 'uebertraegt' | 'ohne-uebertragen' | Ausgang;

const versuche = new Map<string, 'unbestaetigt' | 'bestaetigt'>();
const laufende = new Set<Bestellung>();
let letzte:
	| {
			bestellung: Bestellung;
			uebertragung: Exclude<Uebertragung, 'uebertraegt'>;
			loginIstUngueltig: boolean;
	  }
	| undefined;

export function uebertragungErwarten(bestellung: Bestellung): void {
	const versuch = schluesselVon(bestellung);
	if (!versuche.has(versuch)) versuche.set(versuch, 'unbestaetigt');
}

export function uebertragungBeginnen(bestellung: Bestellung): void {
	uebertragungErwarten(bestellung);
	laufende.add(bestellung);
	if (letzte && istDieselbe(letzte.bestellung, bestellung)) return;
	letzte = { bestellung, uebertragung: 'ungewiss', loginIstUngueltig: false };
}

export function uebertragungBeenden(bestellung: Bestellung, uebertragung: Ausgang): void {
	laufende.delete(bestellung);
	if (uebertragung === 'aktiv') versuche.set(schluesselVon(bestellung), 'bestaetigt');
	if (!letzte || !istDieselbe(letzte.bestellung, bestellung)) return;
	letzte = { bestellung, uebertragung, loginIstUngueltig: uebertragung === 'login-ungueltig' };
}

export function ohneUebertragenMerken(bestellung: Bestellung): void {
	versuche.set(schluesselVon(bestellung), 'bestaetigt');
	const loginIstUngueltig = letzte?.loginIstUngueltig ?? false;
	letzte = { bestellung, uebertragung: 'ohne-uebertragen', loginIstUngueltig };
}

export function uebertragungVon(bestellung: Bestellung): Uebertragung {
	const bisher =
		letzte && istDieselbe(letzte.bestellung, bestellung) ? letzte.uebertragung : 'ungewiss';
	const laeuftNoch = [...laufende].some((laufende) => istDieselbe(laufende, bestellung));
	return laeuftNoch && bisher !== 'aktiv' ? 'uebertraegt' : bisher;
}

export function istGescheitert(bestellung: Bestellung): boolean {
	const uebertragung = uebertragungVon(bestellung);
	return uebertragung === 'nicht-erreichbar' || uebertragung === 'login-ungueltig';
}

export function istLoginUngueltig(bestellung: Bestellung): boolean {
	return !!letzte?.loginIstUngueltig && istDieselbe(letzte.bestellung, bestellung);
}

export function istNieBestaetigt(bestellung: Bestellung): boolean {
	return versuche.get(schluesselVon(bestellung)) === 'unbestaetigt';
}

export function istDieselbe(eine: Bestellung, andere: Bestellung): boolean {
	return schluesselVon(eine) === schluesselVon(andere);
}

function schluesselVon({ id, rezeptversionId, angetipptAm }: Bestellung): string {
	return [id, rezeptversionId, angetipptAm.toISOString()].join(' ');
}
