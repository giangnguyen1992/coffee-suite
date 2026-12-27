import type { Grenzverstoss } from '#lib/maschinengrenzen.ts';
import type { Shotwert } from '#lib/shotwerte.ts';
import { duell, urteilen } from './duell';
import type { Duellurteil } from './duellregel';
import { zuAlt } from './fristen';
import { ganzOderGarNicht } from './ganzOderGarNicht';
import { KORRIGIERBARE, shotwertePruefen, type Korrektur } from './korrektur';
import { shotAendern } from './marken';
import { nachfrageart } from './nachfrageart';
import { shotNachtragen, type Nachtrag, type Nachtragsabsage } from './nachtrag';
import { reglerSetzen } from './regler';
import { eintraegeLesen, shotVerlangen, UEBERHOLT, type GespeicherterShot } from './shot';

type Antwort = { urteil?: Duellurteil; staerke?: number; geschmack?: number };
type Antwortabsage =
	| 'zaehlt-nicht'
	| 'auffaellig'
	| 'zu-spaet'
	| 'kein-duell'
	| 'duell-zaehlt-nicht'
	| 'nicht-eingemahlen';
type Eingetragener = {
	ergebnis: 'gespeichert';
	shotId: string;
	geaendert: Partial<Record<Shotwert, { vorher: number | null; nachher: number | null }>>;
};

export type Shotansage = ({ shotId: string } | { nachtrag: Nachtrag }) &
	Antwort &
	Korrektur & { verunglueckt?: boolean; keinShot?: boolean; jetzt: Date };
export type Shotansageergebnis =
	| Eingetragener
	| Nachtragsabsage
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] }
	| { ergebnis: 'unbekannter-shot' | Antwortabsage };

export function shotAufAnsage(ansage: Shotansage): Shotansageergebnis {
	const verstoesse = shotwertePruefen(ansage);
	if (verstoesse.length > 0) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse };
	return ganzOderGarNicht((): Shotansageergebnis => {
		const eingetragener =
			'nachtrag' in ansage ? nachtragen(ansage.nachtrag, ansage) : korrigieren(ansage);
		if (eingetragener.ergebnis !== 'gespeichert') return eingetragener;
		const absage = antworten(eingetragener.shotId, ansage, ansage.jetzt);
		return absage ? { ergebnis: absage } : eingetragener;
	});
}

function nachtragen(
	nachtrag: Nachtrag,
	{ ertrag, laufzeit, sekundenDisplay, mahlgrad, verunglueckt = false, keinShot, jetzt }: Shotansage
): Eingetragener | Nachtragsabsage {
	const werte = { ertrag, laufzeit, sekundenDisplay, mahlgrad };
	const neuer = shotNachtragen({ ...nachtrag, ...werte, verunglueckt, jetzt });
	if (neuer.ergebnis !== 'gespeichert') return neuer;
	if (keinShot) shotAendern({ id: neuer.shotId, keinShot, jetzt });
	return { ...neuer, geaendert: {} };
}

function korrigieren({
	shotId: id,
	ertrag,
	laufzeit,
	sekundenDisplay,
	mahlgrad,
	verunglueckt,
	keinShot,
	jetzt
}: Extract<Shotansage, { shotId: string }>): Eingetragener | { ergebnis: 'unbekannter-shot' } {
	const [bisheriger] = eintraegeLesen('shot.id = ?', id);
	if (!bisheriger || (bisheriger.keinShot && keinShot !== false)) {
		return { ergebnis: 'unbekannter-shot' };
	}
	const werte = { ertrag, laufzeit, sekundenDisplay, mahlgrad };
	shotAendern({ id, ...werte, verunglueckt, keinShot, jetzt });
	const berichtigter = shotVerlangen(id);
	const geaendert = Object.fromEntries(
		KORRIGIERBARE.filter((feld) => berichtigter[feld] !== bisheriger[feld]).map((feld) => [
			feld,
			{ vorher: bisheriger[feld], nachher: berichtigter[feld] }
		])
	);
	return { ergebnis: 'gespeichert', shotId: id, geaendert };
}

function antworten(
	shotId: string,
	{ urteil, staerke, geschmack }: Antwort,
	jetzt: Date
): Antwortabsage | null {
	const nenntRegler = staerke !== undefined || geschmack !== undefined;
	if (urteil === undefined && !nenntRegler) return null;
	const gefragtes = nachfrageart(shotId, jetzt)?.art;
	const nimmtAn = gefragtes === 'duell' || (gefragtes === 'regler' && urteil === undefined);
	if (!nimmtAn) return absagegrund(shotVerlangen(shotId), jetzt);
	if (urteil !== undefined) urteilen({ shotId, urteil, quelle: 'claude', jetzt });
	if (!nenntRegler) return null;
	const bisherige = shotVerlangen(shotId);
	const regler = {
		staerke: staerke ?? bisherige.staerke,
		geschmack: geschmack ?? bisherige.geschmack
	};
	return reglerSetzen({ shotId, ...regler, jetzt }) === 'gespeichert' ? null : 'nicht-eingemahlen';
}

function absagegrund(
	{ id, zeitpunkt, verunglueckt, keinShot, nurVerlauf }: GespeicherterShot,
	jetzt: Date
): Antwortabsage {
	if (verunglueckt || keinShot) return 'zaehlt-nicht';
	const istUeberholt = eintraegeLesen(`shot.id = ? AND ${UEBERHOLT}`, id).length > 0;
	if (nurVerlauf || istUeberholt || zuAlt(zeitpunkt, jetzt)) return 'zu-spaet';
	const gefragtes = nachfrageart(id, jetzt)?.art;
	if (gefragtes === 'hinweis') return 'auffaellig';
	if (gefragtes === 'regler') return 'kein-duell';
	return duell(id, jetzt) ? 'duell-zaehlt-nicht' : 'nicht-eingemahlen';
}
