import { istBeantwortbar } from './fristen';
import type { Menge } from './mengenregel';

const VERGLEICH_ALT_NACH = 7 * 24 * 60 * 60 * 1000;

export const ZAEHLT_GRUENDE = [
	'neue-packung',
	'mitgerueckt',
	'menge-verfehlt',
	'vergleich-alt',
	'vergleich-passt'
] as const;
export const ENTSCHIEDENE_FOLGEN = ['neue-beste', 'beste-bleibt', 'neues-ziel'] as const;
export const FOLGEN = [...ENTSCHIEDENE_FOLGEN, 'nochmal'] as const;
export const DUELLURTEILE = ['besser', 'gleich', 'schlechter', 'weiss-nicht-mehr'] as const;

export type Duellurteil = (typeof DUELLURTEILE)[number];
type Zaehltgrund = (typeof ZAEHLT_GRUENDE)[number];
export type EntschiedeneFolge = (typeof ENTSCHIEDENE_FOLGEN)[number];
export type Folge = (typeof FOLGEN)[number];
export type Duellzustand = 'offen' | 'aenderbar' | 'entschieden' | 'verfallen';

export type Vergleichsstand<Grund = Exclude<Zaehltgrund, 'menge-verfehlt'>> =
	| { grund: 'nicht-eingemahlen' | 'kein-vergleich'; duell: null }
	| {
			grund: Grund;
			duell: { vergleichsShotId: string; zaehlt: boolean };
	  };

export type Duellstand = Vergleichsstand<Zaehltgrund>;

export function vergleichBeurteilen({
	packungId,
	einmahlung,
	mitgerueckt,
	vergleichsShot,
	zeitpunkt
}: {
	packungId: number;
	einmahlung: { am: Date; mahlgradDerBesten: number } | null;
	mitgerueckt: boolean;
	vergleichsShot: { id: string; packungId: number; mahlgrad: number; zeitpunkt: Date } | null;
	zeitpunkt: Date;
}): Vergleichsstand {
	if (!einmahlung) return { grund: 'nicht-eingemahlen', duell: null };
	if (!vergleichsShot) return { grund: 'kein-vergleich', duell: null };

	const vergleichsShotId = vergleichsShot.id;
	const mitVerworfenemMahlgrad =
		vergleichsShot.zeitpunkt <= einmahlung.am &&
		vergleichsShot.mahlgrad !== einmahlung.mahlgradDerBesten;
	if (vergleichsShot.packungId !== packungId || mitVerworfenemMahlgrad) {
		return { grund: 'neue-packung', duell: { vergleichsShotId, zaehlt: false } };
	}
	if (mitgerueckt) return { grund: 'mitgerueckt', duell: { vergleichsShotId, zaehlt: false } };
	const alter = zeitpunkt.getTime() - vergleichsShot.zeitpunkt.getTime();
	return {
		grund: alter > VERGLEICH_ALT_NACH ? 'vergleich-alt' : 'vergleich-passt',
		duell: { vergleichsShotId, zaehlt: true }
	};
}

export function mengeBeruecksichtigen(stand: Vergleichsstand, menge: Menge): Duellstand {
	if (menge === 'getroffen' || !stand.duell?.zaehlt) return stand;
	return { grund: 'menge-verfehlt', duell: { ...stand.duell, zaehlt: false } };
}

export function folgeVon(zaehlt: boolean, urteil: Duellurteil): Folge {
	if (!zaehlt) return 'nochmal';
	switch (urteil) {
		case 'besser':
			return 'neue-beste';
		case 'gleich':
		case 'schlechter':
			return 'beste-bleibt';
		case 'weiss-nicht-mehr':
			return 'nochmal';
		default:
			return urteil satisfies never;
	}
}

export function duellzustandUm(
	jetzt: Date,
	duell: { zeitpunkt: Date; urteil: Duellurteil | null; shotGueltig: boolean; ueberholt: boolean }
): Duellzustand {
	const beantwortbar = istBeantwortbar(jetzt, duell);
	if (duell.urteil === null) return beantwortbar ? 'offen' : 'verfallen';
	return beantwortbar ? 'aenderbar' : 'entschieden';
}
