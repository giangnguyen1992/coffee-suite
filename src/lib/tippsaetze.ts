import type {
	Mengenhinweis,
	Naechstengrund,
	Rezeptwerte,
	Stehtgrund,
	Tippgrund
} from './server/nachfrage.ts';
import type { Eintrag, GespeichertesGetraenk, Getraenk, Tipp } from './server/rezeptbuch/index.ts';

export type Vergleichswerte = Omit<Rezeptwerte, 'mahlgrad'> & { mahlgrad?: number | null };

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

const TIPPS: Record<Tippgrund, string | { milch: string; pur: string }> = {
	'zu-schwach': { milch: 'Er ging in der Milch unter.', pur: 'Er war wässrig.' },
	'zu-kraeftig': { milch: 'Er hat die Milch erschlagen.', pur: 'Er war zu kräftig.' },
	sauer: { milch: 'Er war spitz und säuerlich.', pur: 'Er war sauer.' },
	bitter: { milch: 'Er war herb und bitter.', pur: 'Er war bitter.' },
	'uebers-ziel': 'Das war zu viel auf einmal, jetzt der halbe Schritt.',
	'richtung-stimmt': 'Die Richtung hat gerade gestimmt.',
	grenze: 'In die andere Richtung geht es an der Maschine nicht weiter.',
	'anderer-wert': 'Die andere Richtung hat nichts gebracht.'
};

const STEHT: Record<Stehtgrund, string> = {
	'passt-so': 'Du hast nichts auszusetzen.',
	'ohne-sieg': 'Drei Versuche ohne Sieg, besser wird es wohl nicht.'
};

const MENGEN: Record<Mengenhinweis['grund'], string | Record<Mengenhinweis['menge'], string>> = {
	'groeber-mahlen': 'Zu wenig und zu langsam: Mahl gröber.',
	'feiner-mahlen': 'Zu viel und zu schnell: Mahl feiner.',
	'maschine-pruefen': 'Prüf Mengenstopp und Kalibrierung der Maschine.',
	'menge-passt-nicht': {
		'zu-wenig': 'In der Tasse war zu wenig.',
		'zu-viel': 'In der Tasse war zu viel.'
	}
};

const NAECHSTE: Record<Naechstengrund, string> = {
	'vergleich-alt': 'Der letzte ist über eine Woche her.',
	'neue-packung': 'Die Packung ist neu.',
	'nicht-eingemahlen': 'Die Packung ist neu.',
	mitgerueckt: 'Die Mühle steht jetzt anders.',
	'kein-vergleich': 'Das neue Ziel braucht einen Shot zum Vergleichen.',
	nochmal: 'Der Neue kommt nochmal dran'
};

const AUFFAELLIG: Record<NonNullable<Eintrag['auffaellig']>, string> = {
	'zu-schnell': 'Lief viel schneller als sonst',
	'zu-langsam': 'Lief viel langsamer als sonst'
};

export function istPur(getraenk: GespeichertesGetraenk): boolean {
	return getraenk === 'espresso';
}

export function tippsatz(grund: Tippgrund, getraenk: GespeichertesGetraenk): string {
	const satz = TIPPS[grund];
	return typeof satz === 'string' ? satz : satz[istPur(getraenk) ? 'pur' : 'milch'];
}

export function istTippgrund(text: string): text is Tippgrund {
	return Object.hasOwn(TIPPS, text);
}

export function stehtsatz(grund: Stehtgrund): string {
	return STEHT[grund];
}

export function stehtworte(grund: Stehtgrund): { titel: string; text: string } {
	return { titel: 'Passt, dein Rezept steht', text: stehtsatz(grund) };
}

export function mengensatz({ grund, menge }: Mengenhinweis): string {
	const satz = MENGEN[grund];
	return typeof satz === 'string' ? satz : satz[menge];
}

export function naechstessatz(grund: Naechstengrund): string {
	return NAECHSTE[grund];
}

export function auffaelligsatz(richtung: Eintrag['auffaellig']): string {
	return richtung ? AUFFAELLIG[richtung] : 'Lief ganz anders als sonst';
}

export function tippworte(
	tipp: Extract<Tipp, { art: 'tipp' }>,
	beste: Vergleichswerte,
	getraenk: Getraenk
): { titel: string; text: string | null } {
	const anders = unterschied(beste, tipp);
	return tipp.von === 'claude'
		? { titel: ['Tipp von Claude', anders].filter(Boolean).join(': '), text: tipp.begruendung }
		: { titel: `Nächstes Mal: ${anders}`, text: tippsatz(tipp.grund, getraenk) };
}

export function unterschied(alte: Vergleichswerte, neue: Vergleichswerte): string {
	const dosis = mehrOderWeniger(neue.dosis - alte.dosis, 'g', 'mehr', 'weniger');
	const ertrag = mehrOderWeniger(neue.ertrag - alte.ertrag, 'g', 'mehr', 'weniger');
	const temperatur = mehrOderWeniger(neue.temperatur - alte.temperatur, '°C', 'heißer', 'kühler');
	const gehtNurMit = dosis && Math.abs(neue.verhaeltnis - alte.verhaeltnis) < 1e-9;
	const mahlgrade = [neue.mahlgrad, alte.mahlgrad].filter((zahl) => typeof zahl === 'number');
	const [neuer, alter] = mahlgrade.map((zahl) => zahlen.format(zahl));
	return [
		dosis && `${dosis} Kaffee`,
		!gehtNurMit && ertrag && `${ertrag} in die Tasse`,
		temperatur,
		JSON.stringify(alte.druckverlauf) !== JSON.stringify(neue.druckverlauf) && 'anderer Druck',
		alter && neuer !== alter && `Mühle auf ${neuer} statt ${alter}`
	]
		.filter(Boolean)
		.join(', ');
}

function mehrOderWeniger(um: number, einheit: string, mehr: string, weniger: string): string {
	const betrag = zahlen.format(Math.abs(um));
	return betrag === '0' ? '' : `${betrag}\u00a0${einheit} ${um > 0 ? mehr : weniger}`;
}
