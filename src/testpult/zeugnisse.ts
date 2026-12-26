import {
	steckbriefSpeichern,
	zeugnisSpeichern,
	type Kaufurteil,
	type Stelle
} from '#lib/server/geschmack/index.ts';
import {
	bestellen,
	dosisAendern,
	mahlgradEintragen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	reglerSetzen,
	rezeptversion,
	shotEintragen,
	urteilen,
	type Getraenk
} from '#lib/server/rezeptbuch/index.ts';
import { kirunaKaufen } from './alltag';
import { ausfuehren, GETRUNKEN, kaufen, NORDLICHT } from './vollesRegal';

export type Antwort = [
	fruchtig: number,
	kraeftig: number,
	kaufurteil: Kaufurteil,
	quelle?: 'claude'
];
type Packung = { bohneId: number; packungId: number };

const TAG = 24 * 60 * 60 * 1000;
const MAHLGRAD = 16;
const SEKUNDEN_JE_GRAMM = 1 / 3;
const LIEBLING: Record<string, Getraenk> = { G: 'flat-white', H: 'cappuccino' };

const ERSTE_STERNWARTE: Record<string, Antwort> = {
	G: [0.6, 0.8, 'immer-wieder'],
	H: [0.2, 0.2, 'immer-wieder']
};
const ERSTES_NORDLICHT: Antwort = [0.3, 0.55, 'immer-wieder'];
const ANTWORTEN: Record<string, Record<string, Antwort>> = {
	Sternwarte: { G: [0.36, 0.62, 'gern-mal'], H: [0.43, 0.3, 'immer-wieder'] },
	Leuchtturm: { G: [0.88, 0.3, 'nicht-nochmal'], H: [0.8, 0.7, 'immer-wieder'] },
	'Erste Bahn': { G: [0.1, 0.76, 'immer-wieder'], H: [0.08, 0.8, 'nicht-nochmal'] },
	Eisbrecher: { G: [0.6, 0.46, 'gern-mal', 'claude'], H: [0.7, 0.12, 'gern-mal'] },
	Sonntagskind: { G: [0.42, 0.28, 'gern-mal'], H: [0.58, 0.54, 'immer-wieder'] },
	Schlafwandler: { G: [0.34, 0.93, 'immer-wieder'], H: [0.24, 0.6, 'nicht-nochmal'] },
	Bergfest: { G: [0.74, 0.08, 'nicht-nochmal'], H: [0.88, 0.32, 'immer-wieder', 'claude'] },
	Morgenmuffel: { G: [0.08, 0.3, 'immer-wieder'], H: [0.32, 0.93, 'nicht-nochmal'] }
};
const KIRUNA: Antwort = [0.78, 0.6, 'gern-mal', 'claude'];
const STECKBRIEFE = [
	{
		kuerzel: 'G',
		ueberschrift: 'Schokolade, Nuss und ordentlich Wumms.',
		saetze: [
			'Am liebsten magst du kräftige, dunkle Bohnen, die nach Kakao und Lakritz schmecken.',
			'Im Flat White dürfen sie ruhig herb sein, dort überdeckt die Milch viel.',
			'Mittlere Röstungen findest du nett, kaufst sie aber selten nach.',
			'Nordlicht liegt dir am besten, wenn der Kakao vor der Kirsche kommt.',
			'Helle Röstungen mit Zitrus oder Grapefruit waren bisher nichts für dich.',
			'Unsicher: Beide hellen Bohnen kamen aus Ostafrika, eine aus Panama würde mehr zeigen.'
		]
	},
	{
		kuerzel: 'H',
		ueberschrift: 'Früchte und Blüten, aber bitte sanft.',
		saetze: [
			'Du magst fruchtige Bohnen, die weich bleiben, etwa mit Zitrone und Jasmin.',
			'Dunkle Röstungen sind dir auch im Cappuccino zu bitter.'
		]
	}
];

export function packungsleben(jetzt: Date) {
	const vor = (tage: number) => new Date(jetzt.getTime() - tage * TAG);

	const trinken = (packung: Packung, kuerzel: string, tage: number, version?: number) => {
		const { bohneId, packungId } = packung;
		const getraenk = LIEBLING[kuerzel] ?? 'espresso';
		const wahl = { kuerzel, bohneId, getraenk, rezeptversionId: version };
		const versuch = bestellen({ ...wahl, jetzt: vor(tage) });
		if (versuch.ergebnis !== 'bestellt') throw new Error(`Es kam ${versuch.ergebnis}`);
		const { id: bestellungId, rezeptversionId } = versuch.bestellung;
		const { dosis = 0, ertrag = 0, mahlgrad } = rezeptversion(rezeptversionId) ?? {};
		if (mahlgrad === null) {
			const eintrag = { rezeptversionId, packungId, vorschlagId: null, kuerzel };
			mahlgradEintragen({ ...eintrag, mahlgrad: MAHLGRAD, quelle: 'app', jetzt: vor(tage) });
		}
		const shotId = `zeugnisse-${packungId}-${kuerzel}-${tage}`;
		shotEintragen({
			id: shotId,
			rezeptversionId,
			packungId,
			bestellungId,
			zeitpunkt: vor(tage),
			mahlgrad: MAHLGRAD,
			dosis,
			ertrag,
			laufzeit: ertrag * SEKUNDEN_JE_GRAMM,
			sekundenDisplay: null,
			werteVon: 'waage',
			kurve: null,
			quelle: 'app',
			jetzt: vor(tage)
		});
		return { shotId, rezeptversionId };
	};
	const antworten = (packungId: number, kuerzel: string, antwort: Antwort, tage: number) => {
		const [fruchtig, kraeftig, kaufurteil, quelle = 'app'] = antwort;
		const stelle: Stelle = { fruchtig, kraeftig };
		zeugnisSpeichern({ kuerzel, packungId, stelle, kaufurteil, quelle, jetzt: vor(tage) });
	};
	const austrinken = (packung: Packung, antwort: Record<string, Antwort>, tage: number) => {
		packungOeffnen({ packungId: packung.packungId, jetzt: vor(tage) });
		if (antwort.G) trinken(packung, 'G', tage - 1);
		if (antwort.H) trinken(packung, 'H', tage - 2);
		packungLeer({ packungId: packung.packungId, jetzt: vor(tage - 9) });
		for (const kuerzel of ['G', 'H']) {
			const seine = antwort[kuerzel];
			if (seine) antworten(packung.packungId, kuerzel, seine, tage - 9);
		}
	};
	return { vor, trinken, antworten, austrinken };
}

export function zeugnisseAnlegen(jetzt: Date): void {
	const { vor, trinken, antworten, austrinken } = packungsleben(jetzt);

	const bohnen = GETRUNKEN.filter(([name]) => name in ANTWORTEN);
	bohnen.forEach((kurz, i) => {
		const tage = 30 + 12 * i;
		const antwort = ANTWORTEN[kurz[0]] ?? {};
		if (kurz[0] !== 'Sternwarte')
			return austrinken(kaufen(ausfuehren(kurz), vor(tage)), antwort, tage);
		const erste = kaufen(ausfuehren(kurz), vor(140));
		austrinken(erste, ERSTE_STERNWARTE, 140);
		const { bohneId } = erste;
		austrinken(
			{ bohneId, packungId: packungSpeichern({ bohneId, jetzt: vor(tage) }) },
			antwort,
			tage
		);
	});

	const erstes = kaufen(NORDLICHT, vor(60));
	packungOeffnen({ packungId: erstes.packungId, jetzt: vor(60) });
	trinken(erstes, 'G', 59);
	packungLeer({ packungId: erstes.packungId, jetzt: vor(51) });
	antworten(erstes.packungId, 'G', ERSTES_NORDLICHT, 51);

	const { bohneId } = erstes;
	const nordlicht = { bohneId, packungId: packungSpeichern({ bohneId, jetzt: vor(20) }) };
	packungOeffnen({ packungId: nordlicht.packungId, jetzt: vor(19) });
	const { rezeptversionId } = trinken(nordlicht, 'G', 18);
	for (const tage of [17, 15, 13]) trinken(nordlicht, 'G', tage);
	for (const tage of [16, 14, 12, 10]) trinken(nordlicht, 'H', tage);
	const staerker = dosisAendern({ rezeptversionId, dosis: 18.5, jetzt: vor(11.5) });
	if (!('rezeptversionId' in staerker)) throw new Error(`Es kam ${staerker.ergebnis}`);
	const { shotId } = trinken(nordlicht, 'G', 11, staerker.rezeptversionId);
	urteilen({ shotId, urteil: 'besser', quelle: 'app', jetzt: vor(11) });
	reglerSetzen({ shotId, staerke: -1, geschmack: 0, jetzt: vor(11) });
	trinken(nordlicht, 'G', 9.5);

	for (const steckbrief of STECKBRIEFE) steckbriefSpeichern({ ...steckbrief, jetzt: vor(6) });
	const kiruna = kirunaKaufen(vor(12));
	packungOeffnen({ packungId: kiruna.packungId, jetzt: vor(9) });
	for (const tage of [8.5, 7.5, 6.5, 5.5, 4.5, 3.5]) trinken(kiruna, 'G', tage);
	for (const tage of [8, 7, 6, 5, 4]) trinken(kiruna, 'H', tage);
	antworten(kiruna.packungId, 'G', KIRUNA, 3);

	packungLeer({ packungId: nordlicht.packungId, jetzt });
}
