import type { Aufspielergebnis } from '../maschine';
import type { Bestellung } from '../rezeptbuch';

export type Uebertragung = 'uebertraegt' | 'ungewiss' | Aufspielergebnis['ergebnis'];

let letzte: { bestellung: Bestellung; uebertragung: Uebertragung } | undefined;

export function uebertragungBeginnen(bestellung: Bestellung): void {
	if (letzte && istDieselbe(letzte.bestellung, bestellung)) return;
	letzte = { bestellung, uebertragung: 'uebertraegt' };
}

export function uebertragungBeenden(bestellung: Bestellung, uebertragung: Uebertragung): void {
	if (letzte && istDieselbe(letzte.bestellung, bestellung)) letzte = { bestellung, uebertragung };
}

export function uebertragungVon(bestellung: Bestellung): Uebertragung {
	return letzte && istDieselbe(letzte.bestellung, bestellung) ? letzte.uebertragung : 'ungewiss';
}

export function istDieselbe(eine: Bestellung, andere: Bestellung): boolean {
	return (
		eine.id === andere.id &&
		eine.rezeptversionId === andere.rezeptversionId &&
		eine.angetipptAm.getTime() === andere.angetipptAm.getTime()
	);
}
