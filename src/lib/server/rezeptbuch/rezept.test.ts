import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import { bestellen, packungOeffnen, packungSpeichern, rezept } from './index';
import {
	bohneAnlegen,
	erstesRezept,
	grundwertSetzen,
	JETZT,
	neueBeste,
	offeneBohne,
	rezeptLesen,
	startvorschlagAnlegen,
	type Werte
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

test('eine neue Bohne braucht nur eine geöffnete Packung, je Bohne ist höchstens eine offen', () => {
	const bohneId = bohneAnlegen();
	const packungId = packungSpeichern({ bohneId, roestdatum: '2026-12-01', jetzt: JETZT });
	const tippen = () => bestellen({ kuerzel: 'G', bohneId, getraenk: 'latte', jetzt: JETZT });

	expect(tippen()).toEqual({ ergebnis: 'keine-offene-packung' });
	expect(rezept({ kuerzel: 'G', bohneId, getraenk: 'latte' })).toBeNull();

	expect(packungOeffnen({ packungId, jetzt: JETZT })).toBe('geoeffnet');
	expect(tippen()).toMatchObject({ ergebnis: 'bestellt', bestellung: { packungId } });
	expect(rezeptLesen('G', bohneId, 'latte').beste.mahlgrad).toBeNull();

	const zweite = packungSpeichern({ bohneId, jetzt: JETZT });
	expect(packungOeffnen({ packungId: zweite, jetzt: JETZT })).toBe('andere-offen');
	expect(tippen()).toMatchObject({ ergebnis: 'bestellt', bestellung: { packungId } });
	expect(packungOeffnen({ packungId, jetzt: JETZT })).toBe('geoeffnet');

	const andere = offeneBohne();
	expect(
		bestellen({ kuerzel: 'G', bohneId: andere.bohneId, getraenk: 'latte', jetzt: JETZT })
	).toMatchObject({ ergebnis: 'bestellt', bestellung: { packungId: andere.packungId } });
});

const VON_CLAUDE: Record<'milch' | 'espresso', Werte> = {
	milch: {
		dosis: 17,
		verhaeltnis: 1.7,
		temperatur: 91,
		druckverlauf: {
			vorbruehen: { dauer: 8, druck: 2, durchfluss: 3 },
			stufen: [
				{ druck: 6, dauer: 10 },
				{ druck: 8.5, dauer: 12 }
			],
			abfall: { dauer: 4, druck: 5 }
		}
	},
	espresso: {
		dosis: 19,
		verhaeltnis: 2.2,
		temperatur: 93,
		druckverlauf: { vorbruehen: null, stufen: [{ druck: 7, dauer: 28 }], abfall: null }
	}
};

const MUTIG = {
	dosis: 16.5,
	verhaeltnis: 2.3,
	temperatur: 95,
	druckverlauf: {
		vorbruehen: null,
		stufen: [{ druck: 6, dauer: 33 }],
		abfall: { dauer: 7, druck: 2 }
	},
	abstand: 1.5
};

test('das erste Rezept nimmt eigenes Milchgetränk, andere Person, Claude, Tabelle', () => {
	const alles = offeneBohne();
	startvorschlagAnlegen(alles.bohneId, 'milch', VON_CLAUDE.milch, 'Fruchtig, also kürzer');
	const helena = erstesRezept('H', alles.bohneId, 'cappuccino');
	expect(helena).toMatchObject({
		herkunft: 'startvorschlag',
		startRezeptversionId: null,
		beste: {
			...VON_CLAUDE.milch,
			nummer: 1,
			herkunft: 'startvorschlag',
			begruendung: 'Fruchtig, also kürzer',
			ertrag: 28.9
		}
	});

	const helenas = neueBeste(helena.beste.id, { ...MUTIG, dosis: 20 });
	expect(erstesRezept('G', alles.bohneId, 'cappuccino')).toMatchObject({
		herkunft: 'andere-person',
		startRezeptversionId: helenas,
		beste: { dosis: 20, herkunft: 'andere-person', begruendung: null }
	});

	const eigene = neueBeste(rezeptLesen('G', alles.bohneId, 'cappuccino').beste.id, MUTIG);
	erstesRezept('H', alles.bohneId, 'latte');
	expect(erstesRezept('G', alles.bohneId, 'latte')).toMatchObject({
		herkunft: 'eigenes-milchgetraenk',
		startRezeptversionId: eigene,
		beste: { dosis: 16.5, herkunft: 'eigenes-milchgetraenk', begruendung: null }
	});

	expect(erstesRezept('G', alles.bohneId, 'espresso')).toMatchObject({
		herkunft: 'tabelle',
		startRezeptversionId: null,
		beste: { dosis: 18, verhaeltnis: 2, herkunft: 'tabelle', begruendung: null }
	});

	const { bohneId } = offeneBohne();
	startvorschlagAnlegen(bohneId, 'espresso', VON_CLAUDE.espresso, 'Mehr Süße');
	expect(erstesRezept('G', bohneId, 'espresso')).toMatchObject({
		herkunft: 'startvorschlag',
		beste: { ...VON_CLAUDE.espresso, begruendung: 'Mehr Süße' }
	});
	expect(erstesRezept('H', bohneId, 'espresso').herkunft).toBe('andere-person');
	expect(erstesRezept('G', bohneId, 'flat-white').herkunft).toBe('tabelle');
});

test('ohne Vorbild gelten die Startwerte zum Röstgrad', () => {
	const vorbruehen = { dauer: 5, druck: 3, durchfluss: 4.5 };
	const tabelle = {
		hell: {
			temperatur: 94,
			ertrag: { 'flat-white': 36, espresso: 45 },
			verhaeltnis: { 'flat-white': 2, espresso: 2.5 },
			druckverlauf: {
				vorbruehen,
				stufen: [{ druck: 9, dauer: 20 }],
				abfall: { dauer: 5, druck: 3 }
			}
		},
		mittel: {
			temperatur: 92,
			ertrag: { 'flat-white': 32.4, espresso: 36 },
			verhaeltnis: { 'flat-white': 1.8, espresso: 2 },
			druckverlauf: { vorbruehen, stufen: [{ druck: 9, dauer: 25 }], abfall: null }
		},
		dunkel: {
			temperatur: 90,
			ertrag: { 'flat-white': 27, espresso: 36 },
			verhaeltnis: { 'flat-white': 1.5, espresso: 2 },
			druckverlauf: { vorbruehen: null, stufen: [{ druck: 8, dauer: 27 }], abfall: null }
		}
	};
	for (const roestgrad of ['hell', 'mittel', 'dunkel'] as const) {
		const { bohneId } = offeneBohne(roestgrad);
		const { temperatur, druckverlauf, ertrag, verhaeltnis } = tabelle[roestgrad];
		for (const getraenk of ['flat-white', 'espresso'] as const) {
			expect(erstesRezept('G', bohneId, getraenk), `${roestgrad} ${getraenk}`).toMatchObject({
				herkunft: 'tabelle',
				beste: {
					dosis: 18,
					verhaeltnis: verhaeltnis[getraenk],
					ertrag: ertrag[getraenk],
					temperatur,
					druckverlauf
				}
			});
		}
	}
});

test('eine Kopie übernimmt alle Werte samt Mahlgrad, danach geht jedes Rezept eigene Wege', () => {
	const { bohneId, packungId } = offeneBohne();
	const original = erstesRezept('H', bohneId, 'flat-white').beste.id;
	neueBeste(original, MUTIG);
	grundwertSetzen(packungId, 20);

	const { abstand, ...werte } = MUTIG;
	const quelle = rezeptLesen('H', bohneId, 'flat-white');
	const kopie = erstesRezept('G', bohneId, 'flat-white');
	expect(quelle.beste).toMatchObject({ ...werte, nummer: 2, mahlgrad: 21.5 });
	expect(kopie.beste).toMatchObject({ ...werte, nummer: 1, mahlgrad: 21.5 });

	neueBeste(quelle.beste.id, { ...MUTIG, dosis: 18, abstand: abstand + 1 });
	expect(rezeptLesen('H', bohneId, 'flat-white').beste).toMatchObject({
		dosis: 18,
		mahlgrad: 22.5
	});
	expect(rezeptLesen('G', bohneId, 'flat-white')).toEqual(kopie);

	const helenas = rezeptLesen('H', bohneId, 'flat-white');
	neueBeste(kopie.beste.id, { ...MUTIG, dosis: 15, abstand: abstand - 2 });
	expect(rezeptLesen('G', bohneId, 'flat-white').beste).toMatchObject({
		dosis: 15,
		mahlgrad: 19.5
	});
	expect(rezeptLesen('H', bohneId, 'flat-white')).toEqual(helenas);
});
