import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	duell,
	mitrueckenVorschlagen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezeptversionen,
	shot,
	shotAufAnsage,
	shotAendern,
	ueberblick,
	verlauf,
	zaehlenLassen,
	type Getraenk
} from './index';
import { bestellt, eingemahlen, mitTipps, spaeter } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type Lage = ReturnType<typeof mitTipps>;
type Angaben = Omit<Parameters<typeof shotAufAnsage>[0], 'jetzt' | 'shotId' | 'nachtrag'>;

const ZWEI_TAGE = 48 * STUNDE;
const gespeichertes = () => datenbank().serialize().toString('base64');
const plus = (zeitpunkt: Date, millisekunden: number) =>
	new Date(zeitpunkt.getTime() + millisekunden);

type Angabe = Pick<Angaben, 'urteil' | 'staerke' | 'geschmack'>;
type Fall = {
	trinken: (lage: Lage) => string;
	nach?: number;
	geht?: Angabe[];
	abgelehnt?: Partial<Record<string, Angabe[]>>;
};

const URTEIL: Angabe = { urteil: 'gleich' };
const REGLER: Angabe = { staerke: 1 };

function neuer({ regeln, probieren, trinken }: Lage, laufzeit?: number): string {
	regeln(0, -1);
	const angenommen = probieren();
	if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
	return trinken(angenommen.rezeptversionId, laufzeit === undefined ? {} : { laufzeit });
}

const FAELLE: Record<string, Fall> = {
	'bis 48 Stunden': {
		trinken: (giang) => neuer(giang),
		nach: ZWEI_TAGE - MINUTE,
		geht: [REGLER, URTEIL]
	},
	'älter als 48 Stunden': {
		trinken: (giang) => neuer(giang),
		nach: ZWEI_TAGE + 1,
		abgelehnt: { 'zu-spaet': [URTEIL, REGLER] }
	},
	'von einem späteren überholt': {
		trinken: (giang) => {
			const shotId = neuer(giang);
			giang.trinken();
			return shotId;
		},
		abgelehnt: { 'zu-spaet': [URTEIL, REGLER] }
	},
	auffällig: { trinken: (giang) => neuer(giang, 15), abgelehnt: { auffaellig: [URTEIL, REGLER] } },
	'auffällig, nach „Zählt doch“': {
		trinken: (giang) => {
			const shotId = neuer(giang, 15);
			zaehlenLassen({ shotId, jetzt: spaeter() });
			return shotId;
		},
		geht: [URTEIL, REGLER]
	},
	'der erste passende ohne Duell': {
		trinken: ({ erster }) => erster,
		geht: [REGLER],
		abgelehnt: { 'kein-duell': [URTEIL, { ...URTEIL, ...REGLER }] }
	},
	'vor dem Einmahlen': {
		trinken: ({ bohneId, packungId, trinken }) => {
			packungLeer({ packungId, jetzt: spaeter() });
			const naechste = packungSpeichern({ bohneId, jetzt: spaeter() });
			packungOeffnen({ packungId: naechste, jetzt: spaeter() });
			return trinken(undefined, { laufzeit: 80 });
		},
		abgelehnt: { 'nicht-eingemahlen': [URTEIL, REGLER, { ...URTEIL, ...REGLER }] }
	}
};

test.each(Object.entries(FAELLE))(
	'ein Shot, %s, nimmt Urteil und Regler wie in der App an, und nach einer Absage ist nichts gespeichert',
	(_, { trinken, nach = 0, geht = [], abgelehnt = {} }) => {
		const shotId = trinken(mitTipps());
		const jetzt = plus(spaeter(), nach);
		const eintragen = (angabe: Angabe) =>
			shotAufAnsage({ shotId, sekundenDisplay: 40, ...angabe, jetzt }).ergebnis;
		const vorher = gespeichertes();
		for (const [grund, angaben] of Object.entries(abgelehnt)) {
			for (const angabe of angaben ?? []) expect(eintragen(angabe)).toBe(grund);
		}
		expect(gespeichertes() === vorher).toBe(true);
		for (const angabe of geht) {
			expect(eintragen(angabe)).toBe('gespeichert');
			expect({ ...shot(shotId), ...duell(shotId, jetzt) }).toMatchObject(angabe);
		}
	}
);

function nachtragenLassen({ bohneId }: { bohneId: number }, getraenk: Getraenk = 'milchgetraenk') {
	return (zeitpunkt: Date | undefined, angaben: Angaben & { rezeptversionId?: number } = {}) => {
		const { rezeptversionId, ...weitere } = angaben;
		const wahl = { kuerzel: 'G', bohneId, getraenk };
		const nachtrag = { ...wahl, zeitpunkt, rezeptversionId };
		return (jetzt: Date) => shotAufAnsage({ nachtrag, ...weitere, jetzt });
	};
}

function idAus(ergebnis: ReturnType<typeof shotAufAnsage>): string {
	if (ergebnis.ergebnis !== 'gespeichert') throw new Error(`Es kam ${ergebnis.ergebnis}`);
	return ergebnis.shotId;
}

test('ein nachgetragener Shot zählt bis 48 Stunden, solange danach keiner mit demselben Rezept kam', () => {
	const lage = eingemahlen();
	const { giang, erster } = lage;
	const nachtragen = nachtragenLassen(lage);
	const erstesMal = shot(erster)?.zeitpunkt ?? new Date(NaN);
	const zeitpunkt = plus(erstesMal, STUNDE);
	const jetzt = plus(zeitpunkt, ZWEI_TAGE);

	const zuAlt = idAus(nachtragen(plus(zeitpunkt, -1))(jetzt));
	expect(shot(zuAlt)).toMatchObject({ nurVerlauf: true, quelle: 'claude', werteVon: 'hand' });
	shotAendern({ id: zuAlt, keinShot: true, jetzt });
	const gerade = idAus(nachtragen(zeitpunkt, { ertrag: 36 })(jetzt));
	expect(shot(gerade)).toMatchObject({ nurVerlauf: false, quelle: 'claude', kurve: null });
	const davor = idAus(nachtragen(plus(zeitpunkt, -5 * MINUTE))(plus(zeitpunkt, 1)));
	expect(shot(davor)).toMatchObject({ nurVerlauf: true });

	const neue = giang.versuch(17);
	const spaetere = plus(zeitpunkt, 2 * STUNDE);
	const angaben = { rezeptversionId: neue, ertrag: 60, urteil: 'besser' } as const;
	const verfehlter = idAus(nachtragen(spaetere, angaben)(jetzt));
	expect(duell(verfehlter, jetzt)).toMatchObject({ urteil: 'besser', folge: 'nochmal' });
	expect(giang.besteId()).toBe(lage.alte);
});

test('Nachtragen füllt die nächste offene Bestellung aus und trägt nichts doppelt ein', () => {
	const giang = mitTipps();
	const { bohneId, wahl, alte } = giang;
	const nachtragen = nachtragenLassen(giang);
	const neue = giang.versuch(17);
	const angetippt = plus(spaeter(), STUNDE);
	const bestellung = bestellt('G', bohneId, 'milchgetraenk', {
		rezeptversionId: neue,
		jetzt: angetippt
	});
	const { packungId } = giang;
	const danach = plus(angetippt, STUNDE);
	mitrueckenVorschlagen({ bohneId, striche: -2, begruendung: 'Gealtert', jetzt: danach });
	expect(giang.annehmen({ jetzt: danach })).toBe('beantwortet');
	expect(giang.mahlgrad()).toBe(18);
	const istOffen = (jetzt: Date) =>
		ueberblick(jetzt)[0]?.bestellungen.some(({ id }) => id === bestellung.id);

	const genannt = plus(angetippt, 10 * MINUTE);
	const jetzt = plus(angetippt, 2 * STUNDE);
	const andere = nachtragen(genannt, { rezeptversionId: alte })(jetzt);
	expect(andere).toMatchObject({ ergebnis: 'andere-version-bestellt' });
	const zuWeitWeg = idAus(nachtragen(plus(angetippt, -31 * MINUTE))(jetzt));
	expect(shot(zuWeitWeg)).toMatchObject({ bestellungId: null, rezeptversionId: alte });
	expect(istOffen(jetzt)).toBe(true);

	const shotId = idAus(nachtragen(genannt, { ertrag: 30 })(jetzt));
	const { rezeptversionId } = bestellung;
	expect(shot(shotId)).toMatchObject({
		bestellungId: bestellung.id,
		rezeptversionId,
		packungId,
		zeitpunkt: angetippt,
		mahlgrad: 20,
		dosis: 17,
		ertrag: 30
	});
	expect(istOffen(jetzt)).toBe(false);

	const doppelt = { ergebnis: 'schon-eingetragen', shotId, keinShot: false };
	const vorher = gespeichertes();
	expect(nachtragen(genannt, { ertrag: 30 })(plus(jetzt, STUNDE))).toEqual(doppelt);
	expect(nachtragen(plus(angetippt, 2 * MINUTE))(jetzt)).toEqual(doppelt);
	expect(gespeichertes() === vorher).toBe(true);
	const imVerlauf = plus(angetippt, -20 * MINUTE);
	const ueberholter = idAus(nachtragen(imVerlauf)(jetzt));
	expect(shot(ueberholter)?.nurVerlauf).toBe(true);
	const wiederholt = nachtragen(plus(imVerlauf, MINUTE))(jetzt);
	expect(wiederholt).toMatchObject({ ergebnis: 'schon-eingetragen', shotId: ueberholter });
	shotAendern({ id: shotId, keinShot: true, jetzt });
	expect(nachtragen(genannt)(jetzt)).toEqual({ ...doppelt, keinShot: true });

	const pech = plus(angetippt, 40 * MINUTE);
	const verunglueckter = idAus(nachtragen(pech, { verunglueckt: true })(jetzt));
	expect(nachtragen(pech, { verunglueckt: true })(jetzt).ergebnis).toBe('schon-eingetragen');
	const zweiterVersuch = idAus(nachtragen(plus(pech, 1.5 * MINUTE))(jetzt));
	expect(verlauf({ ...wahl, seit: angetippt }).map(({ id }) => id)).toEqual([
		zweiterVersuch,
		verunglueckter
	]);

	const aktiveSeit = plus(jetzt, STUNDE);
	const aktive = bestellt('G', bohneId, 'milchgetraenk', {
		rezeptversionId: neue,
		jetzt: aktiveSeit
	});
	const gleichDanach = plus(aktiveSeit, 5 * MINUTE);
	const davor = idAus(nachtragen(plus(aktiveSeit, -5 * MINUTE))(gleichDanach));
	expect(shot(davor)?.bestellungId).toBeNull();
	const gerade = idAus(nachtragen(undefined)(gleichDanach));
	expect(shot(gerade)).toMatchObject({ bestellungId: aktive.id, zeitpunkt: gleichDanach });
	ohneBestellungNachtragen();
});

function ohneBestellungNachtragen() {
	const lage = mitTipps();
	const { alte, waehlen } = lage;
	const nachtragen = nachtragenLassen(lage);
	const damals = plus(spaeter(), 5 * MINUTE);
	for (let i = 0; i < 5; i++) spaeter();
	const tipp = lage.vonClaude({ temperatur: 90 });
	const neue = lage.versuch(17);
	waehlen(neue);
	const jetzt = plus(spaeter(), STUNDE);
	const { rezeptversionId } = bestellt('G', lage.bohneId, 'espresso', { jetzt });
	const vorher = gespeichertes();
	expect(nachtragenLassen(lage, 'espresso')(damals, { rezeptversionId })(jetzt)).toEqual({
		ergebnis: 'damals-kein-rezept'
	});
	for (const [zeitpunkt, angaben, ergebnis] of [
		[plus(jetzt, 1), {}, 'in-der-zukunft'],
		[plus(damals, -365 * 24 * STUNDE), {}, 'keine-packung-offen'],
		[damals, { rezeptversionId: neue }, 'version-zu-jung'],
		[damals, { rezeptversionId: lage.helena.besteId() }, 'fremde-version'],
		[
			jetzt,
			{ rezeptversionId: 'rezeptversionId' in tipp ? tipp.rezeptversionId : 0 },
			'nie-probierter-versuch'
		]
	] as const) {
		expect(nachtragen(zeitpunkt, angaben)(jetzt)).toEqual({ ergebnis });
	}
	expect(gespeichertes() === vorher).toBe(true);

	const id = idAus(nachtragen(damals)(jetzt));
	expect(rezeptversionen(lage.wahl).find(({ istBeste }) => istBeste)?.id).toBe(neue);
	expect(shot(id)).toMatchObject({ rezeptversionId: alte, bestellungId: null, mahlgrad: 20 });
	expect(duell(id, jetzt)).toBeNull();
}
