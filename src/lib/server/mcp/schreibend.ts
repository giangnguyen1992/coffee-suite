import type { Grenzverstoss } from '#lib/maschinengrenzen.ts';
import {
	BEGRUENDUNG_HOECHSTENS,
	type Ablageergebnis,
	type Bestenansageergebnis,
	type Mahlgradansageergebnis,
	type Mitrueckergebnis,
	type Shotansageergebnis
} from '../rezeptbuch';
import { Abgelehnt, beantwortet } from './lesend';

type Absage = Exclude<
	| Ablageergebnis
	| Mitrueckergebnis
	| Shotansageergebnis
	| Mahlgradansageergebnis
	| Bestenansageergebnis,
	{ ergebnis: 'gespeichert' }
>;

export const OHNE_REZEPT =
	'Dieses Rezept gibt es noch nicht. Es entsteht erst beim Antippen in der App.';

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
		case 'unbekannter-shot':
			return 'Diesen Shot gibt es nicht.';
		case 'zaehlt-nicht':
			return 'Der Shot ist verunglückt oder kein Shot. Stimmt das nicht, nimm die Marke im selben Aufruf zurück.';
		case 'auffaellig':
			return 'Der Shot lief viel schneller oder langsamer als sonst. Urteil und Regler gehen erst, wenn jemand in der App „Zählt doch“ tippt.';
		case 'zu-spaet':
			return 'Der Shot ist älter als 48 Stunden, oder danach kam schon einer mit demselben Rezept. Werte und Marken gehen noch, Urteil und Regler nicht mehr.';
		case 'kein-duell':
			return 'Zu diesem Shot gibt es kein Duell, also auch kein Urteil. Wie er schmeckte, sagen staerke und geschmack.';
		case 'duell-zaehlt-nicht':
			return 'Dieses Duell zählt nicht, weil seit dem Vergleichs-Shot die Packung oder der Mahlgrad neu ist. Werte und Marken gehen trotzdem.';
		case 'nicht-eingemahlen':
			return 'Die Packung ist noch nicht eingemahlen. Regler gehen deshalb nicht und ein Urteil nur mit Duell. Werte und Marken gehen trotzdem.';
		case 'schon-eingetragen': {
			const { shotId, keinShot } = absage;
			const danach = keinShot
				? 'Er ist als „kein Shot“ markiert, mit keinShot false holst du ihn zurück.'
				: 'Zum Korrigieren nenn seine shotId.';
			return `Um diese Zeit steht schon der Shot ${shotId} da. ${danach} War es ein anderer, nenn seinen genauen zeitpunkt.`;
		}
		case 'andere-version-bestellt':
			return `Bestellt war um diese Zeit die Rezeptversion ${absage.bestellteId}. Lass rezeptversionId weg, dann gilt sie.`;
		case 'in-der-zukunft':
			return 'Der zeitpunkt liegt in der Zukunft. Nenn einen, der schon war.';
		case 'keine-packung-offen':
			return 'Zu dieser Zeit war keine Packung dieser Bohne offen. Prüf Bohne und zeitpunkt.';
		case 'damals-kein-rezept':
			return 'Zu dieser Zeit gab es dieses Rezept noch nicht. Es entsteht erst beim Antippen in der App.';
		case 'fremde-version':
			return 'Diese Rezeptversion gehört nicht zu diesem Rezept. Lass rezeptversionId weg, dann gilt die damals beste.';
		case 'version-zu-jung':
			return 'Diese Rezeptversion gab es zu der Zeit noch nicht. Lass rezeptversionId weg, dann gilt die damals beste.';
		case 'nie-probierter-tipp':
			return 'Diesen Tipp hat noch niemand probiert, er lag nie auf der Maschine. Lass rezeptversionId weg, dann gilt die damals beste.';
		case 'mahlgrad-fehlt':
			return 'Zu dieser Zeit war kein Mahlgrad eingetragen. Frag, wo die Mühle stand, und nenn die Zahl als mahlgrad.';
		case 'keine-offene-packung':
			return 'Von dieser Bohne ist keine Packung offen. Öffnen kann man eine in der App.';
		case 'kein-rezept':
			return OHNE_REZEPT;
		case 'gerade-aktiv':
			return 'Dieses Getränk ist gerade aktiv. Trag die Zahl in der App unter der Mühle ein, dann bekommt der Shot sie auch.';
		case 'wartender-tipp':
			return 'Das ist der Tipp von Claude. Er wartet in der App auf „Probieren“.';
		case 'gab-es-schon': {
			const { nummer, istBeste } = absage;
			const zurueck = istBeste ? '„Doch wie bisher“ am angetippten Getränk' : '„Zur besten machen“';
			return `Diesen Mahlgrad hat schon ${istBeste ? 'die beste, ' : ''}Version ${nummer}, als Nächstes ist aber eine andere dran. Dorthin zurück geht es mit besteVersionWaehlen oder in der App mit ${zurueck}.`;
		}
		case 'unbekannte-version':
			return 'Diese Rezeptversion gibt es nicht.';
		case 'nie-getrunken':
			return 'Zu dieser Rezeptversion gibt es noch keinen gültigen Shot. In der App geht „Probieren“ oder „Zur besten machen“.';
		default:
			return absage satisfies never;
	}
}

function grenzsatz({ feld, wert, von, bis, ganzzahlig, schritt }: Grenzverstoss): string {
	const [genannter, kleinster, groesster] = [wert, von, bis].map((zahl) => zahlen.format(zahl));
	const stufen = ganzzahlig ? ' in ganzen Zahlen' : schritt ? stufensatz(schritt) : '';
	const nichtNull = feld === 'striche' ? ', aber nicht 0' : '';
	return `${feld} ist ${genannter}, erlaubt ist ${kleinster} bis ${groesster}${stufen}${nichtNull}.`;
}

function stufensatz(schritt: number): string {
	return schritt === 0.5 ? ' in halben Strichen' : ` in Schritten von ${zahlen.format(schritt)}`;
}
