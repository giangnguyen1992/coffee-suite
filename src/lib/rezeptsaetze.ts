import { BEUGUNG, GETRAENKE } from './getraenke.ts';
import type {
	Druckverlauf,
	GespeichertesGetraenk,
	Getraenk,
	Mahlgradverlauf,
	Packungsverlauf
} from './server/rezeptbuch/index.ts';
import type {
	Aenderungsergebnis,
	Versionsangaben,
	Versionsergebnis
} from './server/rezeptstand.ts';
import type { Muehle, Startquelle } from './server/theke/index.ts';
import { istTippgrund, tippsatz, unterschied, type Vergleichswerte } from './tippsaetze.ts';

type Betitelte = Vergleichswerte & {
	nummer: number;
	vorgaenger: (Vergleichswerte & { nummer: number }) | null;
	startquelle: Startquelle | null;
};
type Rezeptname = { getraenk: Getraenk; bohne: string; istOffen: boolean };

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

const HERKUENFTE: Record<Exclude<Versionsangaben['herkunft'], Startquelle['art']>, string> = {
	'von-hand': 'von Hand',
	'von-hand-claude': 'von Claude eingetragen',
	tipp: 'Tipp',
	'tipp-claude': 'Tipp von Claude',
	entdecker: 'Mutig, etwas verändert',
	'entdecker-claude': 'Mutig, von Claude',
	'neues-ziel': 'neues Ziel nach dem Duell'
};

const ERGEBNISSE: Record<Versionsergebnis, string> = {
	'als-naechstes': 'Kommt als Nächstes dran',
	'duell-offen': 'Duell offen',
	gewonnen: 'Gewonnen',
	'gewonnen-mit-neuem-ziel': 'Gewonnen, mit neuem Ziel',
	gleichstand: 'Gleichstand',
	verloren: 'Verloren',
	'ohne-urteil': 'Ohne Urteil',
	'im-duell-gewonnen': 'Im Duell gewonnen',
	'nie-getrunken': 'Noch nie getrunken',
	start: 'Start',
	'ohne-duell': 'Ohne Duell'
};

export function herkunftssatz(herkunft: Versionsangaben['herkunft']): string | undefined {
	switch (herkunft) {
		case 'eigenes-milchgetraenk':
		case 'andere-person':
		case 'startvorschlag':
		case 'tabelle':
			return undefined;
		default:
			return HERKUENFTE[herkunft];
	}
}

export function startsatz(quelle: Startquelle): string {
	switch (quelle.art) {
		case 'eigenes-milchgetraenk':
			return 'Start wie dein früheres Milchgetränk';
		case 'andere-person':
			return `Start wie bei ${quelle.name}`;
		case 'startvorschlag':
			return 'Start nach Claudes Vorschlag';
		case 'tabelle':
			return 'Startwerte nach Röstgrad';
		default:
			return quelle satisfies never;
	}
}

export function ergebnissatz(ergebnis: Versionsergebnis): string {
	return ERGEBNISSE[ergebnis];
}

export function versionstitel(version: Betitelte): string {
	const { startquelle, vorgaenger, nummer } = version;
	if (startquelle) return startsatz(startquelle);
	if (!vorgaenger) return 'Start';
	const anders = unterschied(vorgaenger, version) || 'Anderer Mahlgrad';
	return vorgaenger.nummer === nummer - 1
		? anders
		: `${anders} gegenüber Version ${vorgaenger.nummer}`;
}

export function grundsatz(
	{ herkunft, begruendung }: Pick<Versionsangaben, 'herkunft' | 'begruendung'>,
	getraenk: GespeichertesGetraenk
): string | null {
	if (herkunft !== 'tipp' || begruendung === null) return begruendung;
	return istTippgrund(begruendung) ? tippsatz(begruendung, getraenk) : null;
}

export function ohneMahlgrad({ istOffen }: Pick<Rezeptname, 'istOffen'>): string {
	return istOffen ? 'noch keiner eingetragen' : 'keine Packung offen';
}

export function verhaeltnissatz(verhaeltnis: number): string {
	const genau = `1:${zahlen.format(verhaeltnis)}`;
	const amDisplay = `1:${zahlen.format(Math.round(verhaeltnis * 2) / 2)}`;
	return genau === amDisplay ? genau : `${genau}. Am Display steht ${amDisplay}, das passt so.`;
}

export function druckverlaufssatz({ vorbruehen, stufen, abfall }: Druckverlauf): string {
	const phase = ({ dauer, druck }: { dauer: number; druck: number }) =>
		`${zahlen.format(dauer)} s bei ${zahlen.format(druck)} bar`;
	const phasen = stufen.map(phase).join(', dann ');
	return [
		vorbruehen ? `Vorbrühen ${phase(vorbruehen)}, dann ${phasen}` : phasen,
		abfall && `am Ende auf ${zahlen.format(abfall.druck)} bar`
	]
		.filter(Boolean)
		.join(', ');
}

export function mahlgradtext(mahlgrad: number): string {
	return zahlen.format(mahlgrad);
}

export function zeitachsentitel(ab: Mahlgradverlauf['ab']): string {
	return ab === 'roestung' ? 'Tage nach der Röstung' : 'Tage nach dem Öffnen';
}

export function letzterMahlgrad({ stufen }: Packungsverlauf): number {
	return (stufen.at(-1) ?? stufen[0]).mahlgrad;
}

export function endesatz(vorige: Packungsverlauf): string {
	return `Die vorige Packung endete bei ${mahlgradtext(letzterMahlgrad(vorige))}.`;
}

export function mahlgradverlaufssatz({ ab, diese, vorige }: Mahlgradverlauf): string {
	const stufentext = ({ stufen }: Packungsverlauf) =>
		stufen.map(({ tag, mahlgrad }) => `ab Tag ${tag} ${mahlgradtext(mahlgrad)}`).join(', ');
	return [
		`Mahlgrad nach Tagen seit ${ab === 'roestung' ? 'der Röstung' : 'dem Öffnen'}.`,
		`Diese Packung: ${stufentext(diese)}, heute Tag ${diese.bis}.`,
		vorige && `Vorige Packung: ${stufentext(vorige)}, bis Tag ${vorige.bis}.`
	]
		.filter(Boolean)
		.join(' ');
}

export function leererVerlaufssatz(person: string | undefined, bohne: string | undefined): string {
	if (person === undefined) {
		return bohne === undefined
			? 'Hier steht noch kein Shot.'
			: `Mit ${bohne} steht hier kein Shot.`;
	}
	return `Von ${person} steht hier kein Shot${bohne === undefined ? '' : ` mit ${bohne}`}.`;
}

export function leererClaudesatz(bohne: string | undefined): string {
	return bohne === undefined
		? 'Von Claude steht hier noch nichts.'
		: `Von Claude steht hier nichts zu ${bohne}.`;
}

export function mahlgradwirkung(
	{
		aenderungId,
		vorschlagId,
		eingemahlen
	}: Pick<Muehle, 'aenderungId' | 'vorschlagId' | 'eingemahlen'>,
	{ getraenk, bohne }: Pick<Rezeptname, 'getraenk' | 'bohne'>
): string | undefined {
	if (aenderungId === null) return;
	return !eingemahlen || vorschlagId !== null
		? `Alle Rezepte mit ${bohne} rücken mit.`
		: nurDiesesSatz(getraenk);
}

export function nurDiesesSatz(getraenk: Getraenk): string {
	return `Das gilt nur für ${BEUGUNG[getraenk].deinen} ${GETRAENKE[getraenk]}.`;
}

export function aenderungssatz(
	{ ergebnis }: Exclude<Aenderungsergebnis, { ergebnis: 'gab-es-schon' | 'ueberholt' }>,
	{ getraenk, bohne, istOffen }: Rezeptname
): string {
	const name = GETRAENKE[getraenk];
	switch (ergebnis) {
		case 'bereit':
			return istOffen
				? `Liegt beim nächsten ${name} bereit.`
				: 'Liegt bereit, sobald wieder eine Packung offen ist.';
		case 'jetzt-beste':
			return 'Das ist jetzt dein bestes Rezept.';
		case 'mitgerueckt':
			return `Alle Rezepte mit ${bohne} sind mitgerückt.`;
		case 'claudes-tipp':
			return 'Das ist Claudes Tipp. Tipp auf „Probieren“.';
		case 'ist-beste': {
			const danach = istOffen ? '' : ', sobald wieder eine Packung offen ist';
			return `Das ist dein bestes Rezept. Tipp ${BEUGUNG[getraenk].das} ${name} an und dann „Doch wie bisher“${danach}.`;
		}
		case 'gewaehlt':
			return istOffen
				? `Ist jetzt die beste. Beim nächsten ${name} liegt sie auf der Maschine.`
				: 'Ist jetzt die beste. Sie liegt auf der Maschine, sobald wieder eine Packung offen ist.';
		case 'shot-laeuft':
			return 'Shot läuft, danach geht es.';
		case 'ausserhalb-der-grenzen':
			return 'Die Maschine nimmt dieses Rezept nicht an.';
		default:
			return ergebnis satisfies never;
	}
}
