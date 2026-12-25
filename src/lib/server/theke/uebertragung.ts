import type { Aufspielergebnis } from '../maschine';
import type { Bestellung } from '../rezeptbuch';

export type Uebertragung = 'uebertraegt' | 'ungewiss' | Aufspielergebnis['ergebnis'];

const versuche = new Map<string, 'unbestaetigt' | 'bestaetigt'>();
let letzte: { bestellung: Bestellung; uebertragung: Uebertragung } | undefined;

export function uebertragungErwarten(bestellung: Bestellung): void {
	const versuch = schluesselVon(bestellung);
	if (!versuche.has(versuch)) versuche.set(versuch, 'unbestaetigt');
}

export function uebertragungBeginnen(bestellung: Bestellung): void {
	uebertragungErwarten(bestellung);
	if (letzte && istDieselbe(letzte.bestellung, bestellung)) return;
	letzte = { bestellung, uebertragung: 'uebertraegt' };
}

export function uebertragungBeenden(bestellung: Bestellung, uebertragung: Uebertragung): void {
	if (uebertragung === 'aktiv') versuche.set(schluesselVon(bestellung), 'bestaetigt');
	if (letzte && istDieselbe(letzte.bestellung, bestellung)) letzte = { bestellung, uebertragung };
}

export function uebertragungVon(bestellung: Bestellung): Uebertragung {
	return letzte && istDieselbe(letzte.bestellung, bestellung) ? letzte.uebertragung : 'ungewiss';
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
