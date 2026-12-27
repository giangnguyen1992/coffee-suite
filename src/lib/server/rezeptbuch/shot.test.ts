import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { datenbank, datenbankStarten } from '../datenbank';
import { bestellungBeenden, shot, shotAendern, shotEintragen, ueberblick, verlauf } from './index';
import {
	bestellt,
	erstesRezept,
	JETZT,
	nach,
	neueBeste,
	offeneBohne,
	rezeptLesen,
	verunglueckt,
	VON_HAND
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const KURVE: [number, number][] = [
	[0, 0],
	[120, -3],
	[8050, 41],
	[8050, 41],
	[31400, 362]
];
const GEMESSEN = {
	mahlgrad: 20.5,
	dosis: 18.1,
	ertrag: 36.2,
	laufzeit: 27.4,
	sekundenDisplay: 33,
	werteVon: 'waage',
	kurve: KURVE,
	quelle: 'app'
} as const;

function mitBestellung() {
	const { bohneId, packungId } = offeneBohne();
	const { id: bestellungId, rezeptversionId } = bestellt('G', bohneId, 'milchgetraenk');
	return { bohneId, zuBestellung: { bestellungId, rezeptversionId, packungId } };
}

function rezeptMitBohne() {
	const { bohneId, packungId } = offeneBohne();
	const rezeptversionId = erstesRezept('G', bohneId, 'milchgetraenk').beste.id;
	return {
		eintragen: (id: string, zeitpunkt: Date, jetzt = zeitpunkt) =>
			shotEintragen({
				...VON_HAND,
				id,
				zeitpunkt,
				jetzt,
				rezeptversionId,
				packungId,
				bestellungId: null
			}),
		vergleich: () => rezeptLesen('G', bohneId, 'milchgetraenk').vergleichsShot?.id ?? null
	};
}

const verlaufIds = () => verlauf().map(({ id }) => id);

test('ein Shot behält alle Angaben und zählt für die Rezeptversion, mit der er lief', () => {
	const { bohneId, zuBestellung } = mitBestellung();
	const neue = neueBeste(zuBestellung.rezeptversionId);
	bestellt('G', bohneId, 'milchgetraenk', { jetzt: nach(MINUTE) });
	const vonWaage = { ...GEMESSEN, ...zuBestellung, id: 'waage', zeitpunkt: nach(MINUTE) };

	expect(shotEintragen({ ...vonWaage, jetzt: nach(2 * MINUTE) })).toEqual({
		ergebnis: 'gespeichert',
		shotId: 'waage'
	});
	const milch = { getraenk: 'milchgetraenk', gezogenAls: 'milchgetraenk' };
	const person = { kuerzel: 'G', bohneId, ...milch };
	const marken = { verunglueckt: false, keinShot: false, nurVerlauf: false, auffaellig: null };
	expect(shot('waage')).toEqual({
		...vonWaage,
		...person,
		...marken,
		staerke: null,
		geschmack: null
	});
	expect(ueberblick(nach(2 * MINUTE)).flatMap(({ bestellungen }) => bestellungen)).toEqual([]);
	expect(rezeptLesen('G', bohneId, 'milchgetraenk').vergleichsShot).toEqual(shot('waage'));

	const vonHand = {
		...VON_HAND,
		id: 'hand',
		rezeptversionId: neue,
		packungId: zuBestellung.packungId,
		bestellungId: null
	};
	const jetzt = nach(5 * MINUTE);
	shotEintragen({ ...vonHand, zeitpunkt: nach(STUNDE), jetzt });
	expect(shot('hand')).toMatchObject({ ...vonHand, zeitpunkt: jetzt });
	expect(rezeptLesen('G', bohneId, 'milchgetraenk').vergleichsShot).toEqual(shot('waage'));

	const { kurve: _kurve, ...ohneKurve } = shot('hand') ?? {};
	expect(verlauf()[0]).toEqual(ohneKurve);
	expect(verlaufIds()).toEqual(['hand', 'waage']);
	expect(shot('unbekannt')).toBeNull();
});

test('derselbe Shot kommt nie doppelt an, und eine Antwort von Hand gilt', () => {
	const { zuBestellung } = mitBestellung();
	const vonHand = { ...VON_HAND, ...zuBestellung, id: 'hand', zeitpunkt: JETZT };
	const vonWaage = { ...GEMESSEN, ...zuBestellung, id: 'waage', zeitpunkt: nach(MINUTE) };
	const jetzt = nach(STUNDE);

	expect(shotEintragen({ ...vonHand, jetzt })).toEqual({ ergebnis: 'gespeichert', shotId: 'hand' });
	const antwort = shot('hand');
	expect(shotEintragen({ ...vonHand, ertrag: 40, jetzt })).toEqual({
		ergebnis: 'schon-da',
		shotId: 'hand'
	});
	expect(shot('hand')).toEqual(antwort);
	for (const kurve of [KURVE, [[0, 5]] as [number, number][]]) {
		expect(shotEintragen({ ...vonWaage, kurve, jetzt })).toEqual({
			ergebnis: 'schon-da',
			shotId: 'hand'
		});
		expect(shot('hand')).toEqual({ ...antwort, kurve: KURVE });
	}
	expect(verlaufIds()).toEqual(['hand']);

	const abgesagt = mitBestellung().zuBestellung;
	bestellungBeenden({ bestellungId: abgesagt.bestellungId, jetzt });
	expect(shotEintragen({ ...vonWaage, ...abgesagt, id: 'abgesagt', jetzt })).toEqual({
		ergebnis: 'verworfen'
	});
	expect(shot('abgesagt')).toBeNull();

	const spaet = { wartend: 47 * STUNDE, verfallen: 49 * STUNDE };
	for (const [id, alter] of Object.entries(spaet)) {
		const { zuBestellung: offene } = mitBestellung();
		const angekommen = { ...vonWaage, ...offene, id, zeitpunkt: JETZT, jetzt: nach(alter) };
		expect(shotEintragen(angekommen).ergebnis, id).toBe('gespeichert');
		expect(bestellungBeenden({ bestellungId: offene.bestellungId, jetzt: nach(alter) }), id).toBe(
			'shot'
		);
	}
});

test('ein zu später oder überholter Shot steht für immer nur im Verlauf', () => {
	const alt = rezeptMitBohne();
	const jetzt = nach(48 * STUNDE);
	alt.eintragen('zu alt', nach(-1), jetzt);
	expect(alt.vergleich()).toBeNull();
	alt.eintragen('gerade noch', nach(0), jetzt);
	expect(alt.vergleich()).toBe('gerade noch');

	const ueberholt = rezeptMitBohne();
	ueberholt.eintragen('später', nach(3 * STUNDE));
	ueberholt.eintragen('früher', nach(2 * STUNDE), nach(4 * STUNDE));
	shotAendern({ id: 'später', keinShot: true });
	expect(ueberholt.vergleich()).toBeNull();
	expect(shot('früher')).toMatchObject({ nurVerlauf: true });

	const nachPech = rezeptMitBohne();
	nachPech.eintragen('Pech', nach(3 * STUNDE));
	verunglueckt('Pech');
	expect(nachPech.vergleich()).toBeNull();
	nachPech.eintragen('davor', nach(2 * STUNDE), nach(4 * STUNDE));
	expect(nachPech.vergleich()).toBe('davor');
	expect(verlaufIds()).toEqual(['Pech', 'davor', 'früher', 'gerade noch', 'zu alt']);
});

test('„Kein Shot“ nimmt einen Eintrag überall heraus, Zurückholen stellt ihn wieder her', () => {
	const { eintragen, vergleich } = rezeptMitBohne();
	eintragen('erster', nach(MINUTE));
	eintragen('zweiter', nach(MINUTE));
	const vorher = verlauf();
	expect(verlaufIds()).toEqual(['zweiter', 'erster']);
	expect(vergleich()).toBe('zweiter');

	shotAendern({ id: 'zweiter', keinShot: true });
	expect(eintragen('zweiter', nach(MINUTE))).toMatchObject({ ergebnis: 'schon-da' });
	expect(verlaufIds()).toEqual(['erster']);
	expect(vergleich()).toBe('erster');
	expect(shot('zweiter')).toMatchObject({ keinShot: true });

	shotAendern({ id: 'zweiter', keinShot: false });
	expect(verlauf()).toEqual(vorher);
	expect(vergleich()).toBe('zweiter');
	expect(() => shotAendern({ id: 'dritter', keinShot: true })).toThrow('dritter');
});

test('unmögliche Werte und fremde Packungen oder Rezepte werden ganz abgelehnt', () => {
	const { bohneId, zuBestellung } = mitBestellung();
	const fremde = offeneBohne();
	const fremdesRezept = erstesRezept('H', bohneId, 'milchgetraenk').beste.id;
	const gut = { ...GEMESSEN, ...zuBestellung, id: 'x', zeitpunkt: JETZT, jetzt: JETZT };
	const wartend = ueberblick(JETZT);

	const falsch = {
		'Mahlgrad 101': { mahlgrad: 101 },
		'Dosis 5 g': { dosis: 5 },
		'Ertrag 0': { ertrag: 0 },
		'leere Kurve': { kurve: [] },
		'falsche Bohne': { packungId: fremde.packungId, bestellungId: null },
		'fremdes Rezept': { rezeptversionId: fremdesRezept }
	};
	for (const [fall, werte] of Object.entries(falsch)) {
		expect(() => shotEintragen({ ...gut, ...werte }), fall).toThrow();
		expect(shot('x'), fall).toBeNull();
		expect(ueberblick(JETZT), fall).toEqual(wartend);
	}
	expect(shotEintragen(gut).ergebnis).toBe('gespeichert');
});
