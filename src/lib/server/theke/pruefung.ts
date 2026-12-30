import { aktivesProfil, titelAmDisplay, type AktivesProfil } from '../maschine';
import { reportOnce } from '../reporting';
import type { Bestellung } from '../rezeptbuch';
import { istLoginUngueltig } from './uebertragung';

export type Fremd = { ergebnis: 'fremd'; eigenes: string } & (
	| { grund: 'anderes-profil'; name: string | null }
	| { grund: 'andere-version' }
);
export type Pruefergebnis = { ergebnis: 'passt' } | Fremd;

const NACHFRAGE_MS = 5000;

const letzte = new Map<number, Promise<Pruefergebnis>>();

export function pruefungMerken({ id }: Bestellung, pruefung: Promise<Pruefergebnis>): void {
	letzte.set(id, pruefung);
}

export function pruefungAufheben({ id }: Bestellung): void {
	letzte.delete(id);
}

export async function letztePruefung(bestellungId: number): Promise<Pruefergebnis | undefined> {
	const gemerkte = letzte.get(bestellungId);
	const ergebnis = await gemerkte;
	return letzte.get(bestellungId) === gemerkte ? ergebnis : letztePruefung(bestellungId);
}

export async function profilPruefen(bestellung: Bestellung): Promise<Pruefergebnis> {
	if (istLoginUngueltig(bestellung)) return { ergebnis: 'passt' };
	const erstes = vergleichen(await fragen(), bestellung);
	if (erstes?.ergebnis !== 'fremd') return { ergebnis: 'passt' };
	await new Promise((weiter) => setTimeout(weiter, NACHFRAGE_MS));
	return vergleichen(await fragen(), bestellung) ?? erstes;
}

async function fragen(): Promise<AktivesProfil> {
	try {
		return await aktivesProfil();
	} catch (fehler) {
		reportOnce(fehler, { location: 'theke' }, Date.now());
		return { ergebnis: 'nicht-erreichbar' };
	}
}

function vergleichen(aktives: AktivesProfil, bestellung: Bestellung): Pruefergebnis | null {
	const eigenes = titelAmDisplay(bestellung);
	switch (aktives.ergebnis) {
		case 'eigenes':
			if (aktives.kuerzel !== bestellung.kuerzel || aktives.getraenk !== bestellung.getraenk) {
				return { ergebnis: 'fremd', eigenes, grund: 'anderes-profil', name: aktives.name };
			}
			return aktives.rezeptversionId === bestellung.rezeptversionId
				? { ergebnis: 'passt' }
				: { ergebnis: 'fremd', eigenes, grund: 'andere-version' };
		case 'fremdes':
			return { ergebnis: 'fremd', eigenes, grund: 'anderes-profil', name: aktives.name };
		case 'keine-fellow':
		case 'login-ungueltig':
		case 'nicht-erreichbar':
			return null;
		default:
			return aktives satisfies never;
	}
}
