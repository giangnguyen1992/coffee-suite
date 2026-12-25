import {
	bestellungBeenden,
	rezept,
	rezeptversion,
	shotEintragen,
	type Bestellung,
	type Shotergebnis
} from '../rezeptbuch';
import {
	gemeldeterShot,
	istLaufender,
	laeuftNoch,
	shotAnlegen,
	shotBeenden
} from './laufenderShot';
import { eingetragenerMahlgrad, mahlgradLesen } from './mahlgrad';
import { profilPruefen, pruefungMerken, type Fremd, type Pruefergebnis } from './pruefung';
import { aktiveBestellung, stand, type Stand } from './stand';
import { uebertragungVon } from './uebertragung';

type Eingetragener = Parameters<typeof shotEintragen>[0];
export type Shotbeginn =
	| { ergebnis: 'laeuft'; angaben: Shotangaben }
	| { ergebnis: 'ohne-bestellung' | 'ohne-mahlgrad' | 'beendet' };
export type Shotangaben = ReturnType<typeof angabenLesen>;
export type Shotende =
	| { ergebnis: Extract<Shotergebnis['ergebnis'], 'gespeichert' | 'schon-da'> }
	| { ergebnis: 'verworfen' }
	| Fremd;
type Fertiger = Pick<
	Eingetragener,
	| 'rezeptversionId'
	| 'packungId'
	| 'bestellungId'
	| 'mahlgrad'
	| 'dosis'
	| 'ertrag'
	| 'laufzeit'
	| 'werteVon'
	| 'kurve'
	| 'jetzt'
> & { shotId: string; tropfenVor: number };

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
		if (!rezeptversion(fertiger.rezeptversionId)) return { ergebnis: 'verworfen' };
		const { ergebnis } = shotEintragen({
			...fertiger,
			id: shotId,
			zeitpunkt: vorMillisekunden(tropfenVor, fertiger.jetzt),
			sekundenDisplay: null,
			quelle: 'app'
		});
		return { ergebnis };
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
	return { ergebnis: 'laeuft', angaben: angabenLesen(bestellung, bestellte, mahlgrad, jetzt) };
}

function angabenLesen(
	bestellung: NonNullable<ReturnType<typeof aktiveBestellung>>,
	{ dosis, ertrag, druckverlauf }: NonNullable<ReturnType<typeof rezeptversion>>,
	mahlgrad: number,
	jetzt: Date
) {
	const { id, kuerzel, name, figur, getraenk, rezeptversionId, packungId } = bestellung;
	const vergleichsShot = rezept(bestellung, jetzt)?.vergleichsShot;
	return {
		bestellungId: id,
		person: { kuerzel, name, figur },
		getraenk,
		rezeptversionId,
		packungId,
		mahlgrad,
		dosis,
		ertrag,
		druckverlauf,
		vergleich: vergleichsShot?.kurve
			? { kurve: vergleichsShot.kurve, ertrag: vergleichsShot.ertrag }
			: null
	};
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
