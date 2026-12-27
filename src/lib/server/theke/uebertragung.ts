import type { Aufspielergebnis } from '../maschine';
import type { Bestellung } from '../rezeptbuch';

type Ausgang = 'ungewiss' | Exclude<Aufspielergebnis['ergebnis'], 'shot-laeuft'>;
export type Uebertragung = 'uebertraegt' | 'ohne-uebertragen' | Ausgang;

type Kennzeichen = Pick<Bestellung, 'id' | 'angetipptAm'>;

const versuche = new Map<string, 'unbestaetigt' | 'bestaetigt'>();
const bestellungen = new Map<string, 'nie-bestaetigt' | 'bestaetigt'>();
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

export function uebertragungBeginnen(bestellung: Bestellung, jetzt: Date): void {
	uebertragungErwarten(bestellung);
	const kennung = kennungVon(bestellung);
	const istNeu = bestellung.angetipptAm.getTime() === jetzt.getTime();
	if (istNeu && !bestellungen.has(kennung)) bestellungen.set(kennung, 'nie-bestaetigt');
	laufende.add(bestellung);
	if (letzte && hatSelbeBestellungUndSelbeVersion(letzte.bestellung, bestellung)) return;
	letzte = { bestellung, uebertragung: 'ungewiss', loginIstUngueltig: false };
}

export function uebertragungBeenden(bestellung: Bestellung, uebertragung: Ausgang): void {
	laufende.delete(bestellung);
	if (uebertragung === 'aktiv') bestaetigen(bestellung);
	if (!letzte || !hatSelbeBestellungUndSelbeVersion(letzte.bestellung, bestellung)) return;
	letzte = { bestellung, uebertragung, loginIstUngueltig: uebertragung === 'login-ungueltig' };
}

export function ohneUebertragenMerken(bestellung: Bestellung): void {
	bestaetigen(bestellung);
	const loginIstUngueltig = letzte?.loginIstUngueltig ?? false;
	letzte = { bestellung, uebertragung: 'ohne-uebertragen', loginIstUngueltig };
}

export function uebertragungVon(bestellung: Bestellung): Uebertragung {
	const bisher =
		letzte && hatSelbeBestellungUndSelbeVersion(letzte.bestellung, bestellung)
			? letzte.uebertragung
			: 'ungewiss';
	const laeuftNoch = [...laufende].some((laufende) =>
		hatSelbeBestellungUndSelbeVersion(laufende, bestellung)
	);
	return laeuftNoch && bisher !== 'aktiv' ? 'uebertraegt' : bisher;
}

export function istGescheitert(bestellung: Bestellung): boolean {
	const uebertragung = uebertragungVon(bestellung);
	return uebertragung === 'nicht-erreichbar' || uebertragung === 'login-ungueltig';
}

export function istLoginUngueltig(bestellung: Bestellung): boolean {
	return (
		!!letzte?.loginIstUngueltig && hatSelbeBestellungUndSelbeVersion(letzte.bestellung, bestellung)
	);
}

export function istNieBestaetigt(bestellung: Bestellung): boolean {
	return versuche.get(schluesselVon(bestellung)) === 'unbestaetigt';
}

export function istBestellungNieBestaetigt(bestellung: Kennzeichen): boolean {
	return bestellungen.get(kennungVon(bestellung)) === 'nie-bestaetigt';
}

export function hatSelbeBestellungUndSelbeVersion(eine: Bestellung, andere: Bestellung): boolean {
	return schluesselVon(eine) === schluesselVon(andere);
}

function bestaetigen(bestellung: Bestellung): void {
	versuche.set(schluesselVon(bestellung), 'bestaetigt');
	bestellungen.set(kennungVon(bestellung), 'bestaetigt');
}

function schluesselVon(bestellung: Bestellung): string {
	return `${kennungVon(bestellung)} ${bestellung.rezeptversionId}`;
}

function kennungVon({ id, angetipptAm }: Kennzeichen): string {
	return `${id} ${angetipptAm.toISOString()}`;
}
