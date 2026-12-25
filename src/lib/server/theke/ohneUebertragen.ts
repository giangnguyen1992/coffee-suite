import { bestellen, bestellungBeenden } from '../rezeptbuch';
import { aufDerMaschine } from './aufDerMaschine';
import { laufenderShot } from './laufenderShot';
import { pruefungAufheben } from './pruefung';
import { aktiveBestellung, stand, type Stand } from './stand';
import { istGescheitert, ohneUebertragenMerken, uebertragungVon } from './uebertragung';

type Abgewiesen = { ergebnis: 'ueberholt' | 'shot-laeuft' };
export type Weiterergebnis = { ergebnis: 'weiter' | 'keine-offene-packung' } | Abgewiesen;
export type Verzichtsergebnis = { ergebnis: 'beendet' } | Abgewiesen;

type Verzicht = { bestellungId: number; jetzt: Date };
type Weiter = Verzicht & { rezeptversionId: number };

const UEBERHOLT = { ergebnis: 'ueberholt' } as const;

export function ohneUebertragen(tipp: Weiter): Weiterergebnis & { stand: Stand } {
	return { ...weitermachen(tipp), stand: stand(tipp.jetzt) };
}

export function ohneAufzeichnung(tipp: Verzicht): Verzichtsergebnis & { stand: Stand } {
	return { ...verzichten(tipp), stand: stand(tipp.jetzt) };
}

function weitermachen({ bestellungId, rezeptversionId, jetzt }: Weiter): Weiterergebnis {
	if (laufenderShot(jetzt)) return { ergebnis: 'shot-laeuft' };
	const bestellung = aktiveBestellung(jetzt);
	if (bestellung?.id !== bestellungId) return UEBERHOLT;
	if (
		uebertragungVon(bestellung) === 'ohne-uebertragen' &&
		bestellung.rezeptversionId === rezeptversionId
	) {
		return { ergebnis: 'weiter' };
	}
	const liegt = aufDerMaschine(bestellung);
	const liegtNoch = liegt.art === 'rezept' && liegt.rezeptversionId === rezeptversionId;
	if (!istGescheitert(bestellung) || !liegtNoch) return UEBERHOLT;

	const { kuerzel, bohneId, getraenk } = bestellung;
	const versuch = bestellen({ kuerzel, bohneId, getraenk, rezeptversionId, jetzt });
	if (versuch.ergebnis === 'keine-offene-packung') return versuch;
	if (versuch.ergebnis === 'besetzt') return UEBERHOLT;
	ohneUebertragenMerken(versuch.bestellung);
	pruefungAufheben(versuch.bestellung);
	return { ergebnis: 'weiter' };
}

function verzichten({ bestellungId, jetzt }: Verzicht): Verzichtsergebnis {
	if (laufenderShot(jetzt)) return { ergebnis: 'shot-laeuft' };
	const bestellung = aktiveBestellung(jetzt);
	if (bestellung?.id !== bestellungId || !istGescheitert(bestellung)) return UEBERHOLT;
	bestellungBeenden({ bestellungId, jetzt });
	return { ergebnis: 'beendet' };
}
