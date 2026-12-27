import type { Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { BEGRUENDUNG_HOECHSTENS, type Ablageergebnis, type Mitrueckergebnis } from '../rezeptbuch';
import { Abgelehnt, beantwortet } from './lesend';

type Absage = Exclude<Ablageergebnis | Mitrueckergebnis, { ergebnis: 'gespeichert' }>;

export const SCHREIBEND = { readOnlyHint: false, destructiveHint: false };

const zahlen = new Intl.NumberFormat('de-DE');

export function schreibend<Eingabe, Gespeichertes extends { ergebnis: 'gespeichert' }>(
	speichern: (eingabe: Eingabe, jetzt: Date) => Gespeichertes | Absage,
	antworten: (gespeichertes: Gespeichertes, eingabe: Eingabe, jetzt: Date) => object
) {
	return beantwortet((eingabe: Eingabe, jetzt) => {
		const ausgang = speichern(eingabe, jetzt);
		if (istAbsage(ausgang)) throw new Abgelehnt(absagesatz(ausgang));
		return antworten(ausgang, eingabe, jetzt);
	});
}

function istAbsage(ausgang: { ergebnis: 'gespeichert' } | Absage): ausgang is Absage {
	return ausgang.ergebnis !== 'gespeichert';
}

function absagesatz(absage: Absage): string {
	switch (absage.ergebnis) {
		case 'ausserhalb-der-grenzen':
			return `Nicht gespeichert. ${absage.verstoesse.map(grenzsatz).join(' ')}`;
		case 'begruendung-zu-lang':
			return `Die Begründung darf höchstens ${BEGRUENDUNG_HOECHSTENS} Zeichen haben.`;
		case 'kein-mahlgrad':
			return 'Das geht nur mit einer offenen Packung, zu der schon ein Mahlgrad eingetragen ist.';
		case 'wie-die-beste':
			return 'Das sind die Werte der besten Rezeptversion. Nenn mindestens einen anderen Wert.';
		default:
			return absage satisfies never;
	}
}

function grenzsatz({ feld, wert, von, bis, ganzzahlig, schritt }: Grenzverstoss): string {
	const [genannter, kleinster, groesster] = [wert, von, bis].map((zahl) => zahlen.format(zahl));
	const stufen = ganzzahlig ? ' in ganzen Zahlen' : schritt ? ' in halben Strichen' : '';
	const nichtNull = feld === 'striche' ? ', aber nicht 0' : '';
	return `${feld} ist ${genannter}, erlaubt ist ${kleinster} bis ${groesster}${stufen}${nichtNull}.`;
}
