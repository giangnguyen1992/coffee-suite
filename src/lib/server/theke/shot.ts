import {
	bestellungBeenden,
	rezeptversion,
	shot,
	shotEintragen,
	type Bestellung
} from '../rezeptbuch';
import { wurdeAbgeloest } from './abloesung';
import {
	gemeldeterShot,
	istLaufender,
	laeuftNoch,
	shotAnlegen,
	shotBeenden
} from './laufenderShot';
import { eingetragenerMahlgrad, mahlgradLesen } from './mahlgrad';
import { profilPruefen, pruefungMerken, type Fremd, type Pruefergebnis } from './pruefung';
import { shotangaben, vergleichLesen, type Shotangaben } from './shotangaben';
import type { Shotmeldung } from './shotmeldung';
import { aktiveBestellung, stand, type Stand } from './stand';
import { uebertragungVon } from './uebertragung';

export type Shotbeginn =
	| { ergebnis: 'laeuft'; angaben: Shotangaben }
	| { ergebnis: 'ohne-bestellung' | 'ohne-mahlgrad' | 'beendet' };
export type Shotende =
	| { ergebnis: 'gespeichert' }
	| { ergebnis: 'schon-da'; shotId: string }
	| { ergebnis: 'verworfen' }
	| Fremd;
type Fertiger = Shotmeldung & { jetzt: Date };

export function shotBegonnen({
	shotId,
	tropfenVor,
	jetzt
}: {
	shotId: string;
	tropfenVor: number;
	jetzt: Date;
}): Shotbeginn {
	const bekannter = gemeldeterShot(shotId);
	if (bekannter) {
		laeuftNoch(shotId, jetzt);
		return bekannter.antwort;
	}
	const bestellung = bestellungVor(vorMillisekunden(tropfenVor, jetzt), jetzt);
	const antwort = zuordnen(bestellung, jetzt);
	const pruefung =
		bestellung && antwort.ergebnis === 'laeuft' ? pruefen(shotId, bestellung, jetzt) : undefined;
	pruefung?.catch(() => undefined);
	if (bestellung && pruefung) pruefungMerken(bestellung, pruefung);
	shotAnlegen(shotId, { antwort, pruefung }, jetzt);
	return antwort;
}

export async function profilpruefung({
	shotId
}: {
	shotId: string;
}): Promise<Pruefergebnis | { ergebnis: 'kein-shot' }> {
	return (await gemeldeterShot(shotId)?.pruefung) ?? { ergebnis: 'kein-shot' };
}

export async function shotFertig(fertiger: Fertiger): Promise<Shotende & { stand: Stand }> {
	const ende = await speichern(fertiger);
	return { ...ende, stand: stand(fertiger.jetzt) };
}

export function shotAbbrechen({ shotId, jetzt }: { shotId: string; jetzt: Date }): Stand {
	shotBeenden(shotId);
	return stand(jetzt);
}

async function speichern({ shotId, tropfenVor, ...fertiger }: Fertiger): Promise<Shotende> {
	const pruefung = await gemeldeterShot(shotId)?.pruefung;
	const ende = pruefung?.ergebnis === 'fremd' ? pruefung : eintragen();
	shotBeenden(shotId);
	return ende;

	function eintragen(): Shotende {
		const { rezeptversionId, bestellungId, jetzt } = fertiger;
		if (!rezeptversion(rezeptversionId)) return { ergebnis: 'verworfen' };
		const zeitpunkt = vorMillisekunden(tropfenVor, jetzt);
		if (!shot(shotId) && bestellungId !== null && wurdeAbgeloest(bestellungId, zeitpunkt)) {
			return { ergebnis: 'verworfen' };
		}
		const gespeicherter = shotEintragen({
			...fertiger,
			id: shotId,
			zeitpunkt,
			sekundenDisplay: null,
			quelle: 'app'
		});
		return gespeicherter.ergebnis === 'schon-da'
			? gespeicherter
			: { ergebnis: gespeicherter.ergebnis };
	}
}

function bestellungVor(ersterTropfen: Date, jetzt: Date) {
	const aktive = aktiveBestellung(jetzt);
	if (!aktive || aktive.angetipptAm >= ersterTropfen) return null;
	const uebertragung = uebertragungVon(aktive);
	return uebertragung === 'aktiv' || uebertragung === 'ohne-uebertragen' ? aktive : null;
}

function zuordnen(bestellung: ReturnType<typeof bestellungVor>, jetzt: Date): Shotbeginn {
	if (!bestellung) return { ergebnis: 'ohne-bestellung' };
	const bestellte = rezeptversion(bestellung.rezeptversionId);
	if (!bestellte) throw new Error(`Der Bestellung ${bestellung.id} fehlt ihr Rezept`);
	const mahlgrad = eingetragenerMahlgrad(mahlgradLesen(bestellung, bestellte));
	if (mahlgrad === null) return { ergebnis: 'ohne-mahlgrad' };
	const angaben = {
		...shotangaben(bestellung, bestellte, mahlgrad),
		vergleich: vergleichLesen(bestellung, jetzt)
	};
	return { ergebnis: 'laeuft', angaben };
}

async function pruefen(
	shotId: string,
	bestellung: Bestellung,
	jetzt: Date
): Promise<Pruefergebnis> {
	const pruefung = await profilPruefen(bestellung);
	const gibtEsNoch = rezeptversion(bestellung.rezeptversionId) !== null;
	if (pruefung.ergebnis === 'fremd' && istLaufender(shotId) && gibtEsNoch) {
		bestellungBeenden({ bestellungId: bestellung.id, jetzt });
	}
	return pruefung;
}

function vorMillisekunden(vergangen: number, jetzt: Date): Date {
	return new Date(jetzt.getTime() - vergangen);
}
