import type { Grenzverstoss } from '#lib/maschinengrenzen.ts';
import type { DictatedBeanResult, FoundBean, StartingSuggestionResult } from '../beanCatalog';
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

type CatalogRefusal = Exclude<DictatedBeanResult | StartingSuggestionResult, { result: 'saved' }>;

type Saved = { ergebnis: 'gespeichert' } | { result: 'saved' };

export const OHNE_REZEPT =
	'Dieses Rezept gibt es noch nicht. Es entsteht erst beim Antippen in der App.';

const REASON_TOO_LONG = `Die Begründung darf höchstens ${BEGRUENDUNG_HOECHSTENS} Zeichen haben.`;

export const SCHREIBEND = { readOnlyHint: false, destructiveHint: false };

const zahlen = new Intl.NumberFormat('de-DE');

export function schreibend<Eingabe, Gespeichertes extends Saved>(
	speichern: (eingabe: Eingabe, jetzt: Date) => Gespeichertes | Absage | CatalogRefusal,
	antworten: (gespeichertes: Gespeichertes, eingabe: Eingabe, jetzt: Date) => object
) {
	return beantwortet((eingabe: Eingabe, jetzt) => {
		const ausgang = speichern(eingabe, jetzt);
		if (istAbsage(ausgang)) {
			const message = 'result' in ausgang ? catalogRefusalText(ausgang) : absagesatz(ausgang);
			throw new Abgelehnt(message);
		}
		return antworten(ausgang, eingabe, jetzt);
	});
}

function istAbsage(ausgang: Saved | Absage | CatalogRefusal): ausgang is Absage | CatalogRefusal {
	return 'result' in ausgang ? ausgang.result !== 'saved' : ausgang.ergebnis !== 'gespeichert';
}

function outsideLimitsText(violations: Grenzverstoss[]): string {
	return `Nicht gespeichert. ${violations.map(grenzsatz).join(' ')}`;
}

function absagesatz(absage: Absage): string {
	switch (absage.ergebnis) {
		case 'ausserhalb-der-grenzen':
			return outsideLimitsText(absage.verstoesse);
		case 'begruendung-zu-lang':
			return REASON_TOO_LONG;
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
			return 'Der Shot ist älter als 48 Stunden, danach kam schon einer mit demselben Rezept, oder er gehört zu einem früheren Milch-Rezept, das die App nicht mehr anbietet. Werte und Marken gehen noch, Urteil und Regler nicht mehr.';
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
		case 'nie-probierter-versuch':
			return 'Diesen Tipp hat noch niemand probiert, er lag nie auf der Maschine. Lass rezeptversionId weg, dann gilt die damals beste.';
		case 'mahlgrad-fehlt':
			return 'Zu dieser Zeit war kein Mahlgrad eingetragen. Frag, wo die Mühle stand, und nenn die Zahl als mahlgrad.';
		case 'keine-offene-packung':
			return 'Von dieser Bohne ist keine Packung offen. Öffnen kann man eine in der App.';
		case 'kein-rezept':
			return OHNE_REZEPT;
		case 'gerade-aktiv':
			return 'Dieses Getränk ist gerade aktiv. Trag die Zahl in der App unter der Mühle ein, dann bekommt der Shot sie auch.';
		case 'wartender-versuch':
			return 'Das gehört zu Claudes wartendem Vorschlag. Er kommt in der App mit „Probieren“ dran.';
		case 'gab-es-schon': {
			const { nummer, istBeste } = absage;
			const zurueck = istBeste ? '„Doch wie bisher“ am angetippten Getränk' : '„Zur besten machen“';
			return `Diesen Mahlgrad hat schon ${istBeste ? 'die beste, ' : ''}Version ${nummer}, als Nächstes ist aber eine andere dran. Dorthin zurück geht es mit besteVersionWaehlen oder in der App mit ${zurueck}.`;
		}
		case 'unbekannte-version':
			return 'Diese Rezeptversion gibt es nicht.';
		case 'weggefallen':
			return 'Diese Rezeptversion gehört zu einem früheren Milch-Rezept, das die App nicht mehr anbietet. Leg ihre Werte mit rezeptVorschlagen als Tipp zum milchgetraenk ab.';
		case 'nie-getrunken':
			return 'Zu dieser Rezeptversion gibt es noch keinen gültigen Shot. In der App geht „Probieren“ oder „Zur besten machen“.';
		default:
			return absage satisfies never;
	}
}

function catalogRefusalText(refusal: CatalogRefusal): string {
	switch (refusal.result) {
		case 'outside-limits':
			return outsideLimitsText(refusal.violations);
		case 'reason-too-long':
			return REASON_TOO_LONG;
		case 'recipe-exists': {
			const kind = refusal.kind === 'milch' ? 'das Milchgetränk' : 'Espresso';
			return `Nicht gespeichert. Für ${kind} gibt es zu dieser Bohne schon ein Rezept, ein erster Vorschlag bliebe ohne Wirkung. Nimm rezeptVorschlagen.`;
		}
		case 'name-missing':
			return 'Der Name fehlt. Eine neue Bohne braucht in angaben name und roestgrad, eine vorhandene nennst du mit bohneId.';
		case 'roast-level-missing':
			return 'Der Röstgrad fehlt. Frag nach, ob die Bohne hell, mittel oder dunkel geröstet ist, und rate nicht aus Farbe oder Geschmackswörtern.';
		case 'already-exists': {
			const { beans, isCorrection } = refusal;
			const same = isCorrection
				? 'Ist es dieselbe, steht sie doppelt im Katalog, und welche Karte bleibt, entscheidet man in der App.'
				: 'Ist es dieselbe, nenn ihre bohneId mit neuePackung: true.';
			return `Nicht gespeichert, die gibt es vielleicht schon: ${beans.map(bohnenzeile).join('; ')}. ${same} Hat jemand gesagt, dass es eine andere ist, nimm trotzdem: true.`;
		}
		case 'just-saved': {
			const { beanId, bagId } = refusal;
			const saved = `Bohne ${beanId}${bagId === null ? '' : ` mit Packung ${bagId}`}`;
			return `Aus diesem Aufruf ist nichts gespeichert: ${saved} steht seit höchstens zwei Minuten schon im Katalog. Weitere Angaben schickst du noch einmal, mit bohneId und ohne neuePackung. Eine zweite gleiche Tüte trägst du in ein paar Minuten mit neuePackung: true ein, oder jemand macht es in der App.`;
		}
		case 'unknown-bean':
			return 'Diese Bohne gibt es nicht. bohnenSuchen nennt die richtigen Kennungen.';
		case 'foreign-bag':
			return 'Diese Packung gehört nicht zu dieser Bohne. bohnenSuchen nennt die richtigen.';
		case 'bag-without-bean':
			return 'Nenn zu packungId auch die bohneId.';
		case 'new-and-old-bag':
			return 'Nenn entweder neuePackung oder packungId, nicht beides.';
		case 'roast-date-without-bag':
			return 'Zu welcher Packung gehört das Röstdatum? Nenn packungId, oder neuePackung: true für eine neue.';
		case 'bag-without-roast-date':
			return 'An einer Packung lässt sich nur das Röstdatum berichtigen. Nenn roestdatum, mit null nimmst du es weg.';
		case 'nothing-to-change':
			return 'Nenn, was sich ändern soll: angaben, neuePackung oder packungId mit roestdatum.';
		default:
			return refusal satisfies never;
	}
}

function bohnenzeile({ id, name, roaster: roesterei, roastLevel: roestgrad }: FoundBean): string {
	return `bohneId ${id}, ${name}, ${roesterei ?? 'ohne Rösterei'}, ${roestgrad}`;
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
