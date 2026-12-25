import {
	bestellen,
	mahlgradEintragen as eintragen,
	mahlgradZurueck as zurueckstellen,
	mitrueckenBeantworten,
	rezeptversion,
	type Bestellung
} from '../rezeptbuch';
import { laufenderShot } from './laufenderShot';
import { muehleLesen, rueckwegFinden, type Muehle } from './muehle';
import { aktiveBestellung, stand, type Stand } from './stand';
import { uebertragungErwarten } from './uebertragung';

export type Gesehen = Pick<Muehle, 'aenderungId' | 'vorschlagId' | 'eingemahlen'> & {
	bestellungId: number;
	rezeptversionId: number;
};
type Umbestellt = { ergebnis: 'umbestellt'; rezeptversionId: number };
type Abgewiesen = { ergebnis: 'ueberholt' | 'shot-laeuft' };
export type Eintragergebnis =
	| { ergebnis: 'eingetragen' | 'unveraendert' }
	| Umbestellt
	| Abgewiesen;
export type Antwortergebnis = { ergebnis: 'beantwortet' } | Abgewiesen;
export type Rueckergebnis = { ergebnis: 'zurueckgestellt' } | Umbestellt | Abgewiesen;

type Lage = {
	bestellung: Bestellung;
	bestellte: NonNullable<ReturnType<typeof rezeptversion>>;
	muehle: Muehle;
};
type Tipp = { gesehen: Gesehen; jetzt: Date };

const UEBERHOLT = { ergebnis: 'ueberholt' } as const;

export function mahlgradEintragen({
	mahlgrad,
	...tipp
}: Tipp & { mahlgrad: number }): Eintragergebnis & { stand: Stand } {
	return wennAktuell(tipp, ({ bestellung, muehle }): Eintragergebnis => {
		const { kuerzel, rezeptversionId } = bestellung;
		const { packungId, vorschlagId } = muehle;
		const { jetzt } = tipp;
		const eintrag = { kuerzel, rezeptversionId, packungId, vorschlagId, mahlgrad, jetzt };
		const ergebnis = eintragen({ ...eintrag, quelle: 'app' });
		return ergebnis.ergebnis === 'nur-dieses-rezept'
			? umbestellen(bestellung, ergebnis.rezeptversionId, jetzt)
			: ergebnis;
	});
}

export function passtSo(tipp: Tipp): Antwortergebnis & { stand: Stand } {
	return wennAktuell(tipp, ({ bestellung, muehle }): Antwortergebnis => {
		const { aenderungId, vorschlagId } = muehle;
		if (aenderungId === null || !(muehle.vorschlag || muehle.passtSo)) return UEBERHOLT;
		const { kuerzel } = bestellung;
		const antwort = { aenderungId, vorschlagId, kuerzel, jetzt: tipp.jetzt };
		return { ergebnis: mitrueckenBeantworten({ ...antwort, antwort: 'passt-so' }) };
	});
}

export function mahlgradZurueck(tipp: Tipp): Rueckergebnis & { stand: Stand } {
	return wennAktuell(tipp, ({ bestellung, bestellte, muehle }): Rueckergebnis => {
		const weg = muehle.zurueck === null ? null : rueckwegFinden(bestellte);
		if (!weg) return UEBERHOLT;
		if (weg.art === 'zur-besten') return umbestellen(bestellung, weg.rezeptversionId, tipp.jetzt);
		const { kuerzel } = bestellung;
		const { aenderungId } = weg;
		return { ergebnis: zurueckstellen({ aenderungId, kuerzel, jetzt: tipp.jetzt }) };
	});
}

function wennAktuell<Ergebnis>(
	{ gesehen, jetzt }: Tipp,
	handeln: (lage: Lage) => Ergebnis
): (Ergebnis | Abgewiesen) & { stand: Stand } {
	const lage = lagePruefen(gesehen, jetzt);
	const ergebnis = 'ergebnis' in lage ? lage : handeln(lage);
	return { ...ergebnis, stand: stand(jetzt) };
}

function lagePruefen(gesehen: Gesehen, jetzt: Date): Lage | Abgewiesen {
	if (laufenderShot(jetzt)) return { ergebnis: 'shot-laeuft' };
	const bestellung = aktiveBestellung(jetzt);
	const bestellte = bestellung && rezeptversion(bestellung.rezeptversionId);
	const muehle = bestellte && muehleLesen(bestellung, bestellte);
	if (
		!muehle ||
		bestellung.id !== gesehen.bestellungId ||
		bestellung.rezeptversionId !== gesehen.rezeptversionId ||
		muehle.aenderungId !== gesehen.aenderungId ||
		muehle.vorschlagId !== gesehen.vorschlagId ||
		muehle.eingemahlen !== gesehen.eingemahlen
	) {
		return UEBERHOLT;
	}
	return { bestellung, bestellte, muehle };
}

function umbestellen(
	{ kuerzel, bohneId, getraenk }: Bestellung,
	rezeptversionId: number,
	jetzt: Date
): Umbestellt {
	const versuch = bestellen({ kuerzel, bohneId, getraenk, rezeptversionId, jetzt });
	if (versuch.ergebnis !== 'bestellt') throw new Error(`Beim Umbestellen kam ${versuch.ergebnis}`);
	uebertragungErwarten(versuch.bestellung);
	return { ergebnis: 'umbestellt', rezeptversionId };
}
