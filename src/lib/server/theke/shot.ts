import {
	bestellungBeenden,
	rezeptversion,
	shot,
	shotEintragen,
	type Bestellung
} from '../rezeptbuch';
import { passtZurBestellung, wurdeAbgeloest } from './abloesung';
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
	| { ergebnis: 'verworfen'; grund: 'gab-keinen' | 'ohne-bestellung' | 'abgeloest' }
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
	try {
		const pruefung = await gemeldeterShot(shotId)?.pruefung;
		return pruefung?.ergebnis === 'fremd' ? pruefung : eintragen();
	} finally {
		shotBeenden(shotId);
	}

	function eintragen(): Shotende {
		const { rezeptversionId, packungId, bestellungId, jetzt } = fertiger;
		if (!rezeptversion(rezeptversionId)) return verworfen('ohne-bestellung');
		const zeitpunkt = vorMillisekunden(tropfenVor, jetzt);
		if (!shot(shotId) && bestellungId !== null) {
			const passt = passtZurBestellung({ bestellungId, rezeptversionId, packungId });
			if (!passt) return verworfen('ohne-bestellung');
			if (wurdeAbgeloest(bestellungId, zeitpunkt)) return verworfen('abgeloest');
		}
		const gespeicherter = shotEintragen({
			...fertiger,
			id: shotId,
			zeitpunkt,
			sekundenDisplay: null,
			quelle: 'app'
		});
		switch (gespeicherter.ergebnis) {
			case 'gespeichert':
				return { ergebnis: 'gespeichert' };
			case 'schon-da':
				return { ergebnis: 'schon-da', shotId: gespeicherter.shotId };
			case 'verworfen':
				return verworfen('gab-keinen');
			default:
				return gespeicherter satisfies never;
		}
	}
}

function verworfen(grund: Extract<Shotende, { ergebnis: 'verworfen' }>['grund']): Shotende {
	return { ergebnis: 'verworfen', grund };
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
