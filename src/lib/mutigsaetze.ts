import type { Entdecker, Getraenk, Nochmal } from './server/rezeptbuch/index.ts';
import { GETRAENKE } from './getraenke.ts';
import { unterschied, type Vergleichswerte } from './tippsaetze.ts';

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function mutigworte(
	{ erwarteteLaufzeit, begruendung, vonClaude, ...neue }: Entdecker,
	normale: Vergleichswerte
): { titel: string; werte: string; text: string | null } {
	const laeuft = erwarteteLaufzeit !== null && `läuft etwa ${sekunden(erwarteteLaufzeit)}`;
	return {
		titel: 'Mutig heute?',
		werte: [unterschied(normale, neue), laeuft].filter(Boolean).join(', '),
		text: vonClaude ? `Von Claude: ${begruendung}` : begruendung
	};
}

export function wartesatz(wartet: NonNullable<Entdecker['wartet']>): string {
	switch (wartet) {
		case 'nicht-eingemahlen':
			return 'Geht, sobald die Packung eingemahlen ist.';
		case 'kein-vergleich':
		case 'neue-packung':
		case 'mitgerueckt':
			return 'Trink erst einen normalen zum Vergleichen.';
		default:
			return wartet satisfies never;
	}
}

export function nochmalworte({ zeit, laufzeit, erwarteteLaufzeit, mahlgrad }: Nochmal) {
	const zeiten = `${sekunden(laufzeit)} statt ${sekunden(erwarteteLaufzeit)}`;
	return {
		titel: `Lief ${zeit === 'zu-schnell' ? 'schneller' : 'langsamer'} als gedacht`,
		text: `${zeiten}. Mit der Mühle auf ${zahlen.format(mahlgrad)} passt es vielleicht.`
	};
}

export function chatsatz({
	getraenk,
	bohne,
	person
}: {
	getraenk: Getraenk;
	bohne: string;
	person: string;
}): string {
	const was = `${GETRAENKE[getraenk]} mit ${bohne}, für ${person}`;
	return `Ich hätte Lust auf etwas ganz anderes: ${was}. Was schlägst du vor?`;
}

function sekunden(zahl: number): string {
	return `${zahlen.format(zahl)}\u00a0s`;
}
