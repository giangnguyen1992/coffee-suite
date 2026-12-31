import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { datenbank, datenbankStarten } from '../datenbank';
import { bestellungBeenden, packungLeer, rezept, shotEintragen, ueberblick } from './index';
import {
	bestellt,
	JETZT,
	nach,
	neueBeste,
	offeneBohne,
	rezeptLesen,
	tippen,
	VON_HAND
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

function offen(jetzt = JETZT) {
	return Object.fromEntries(
		ueberblick(jetzt).map(({ kuerzel, bestellungen }) => [
			kuerzel,
			bestellungen.map(({ id, zustand }) => [id, zustand])
		])
	);
}

test('höchstens eine Bestellung ist aktiv, und jede verdrängte wartet auf eine Antwort', () => {
	const { bohneId } = offeneBohne();
	const milchgetraenk = bestellt('H', bohneId, 'milchgetraenk');
	expect(milchgetraenk).toEqual({
		...milchgetraenk,
		kuerzel: 'H',
		getraenk: 'milchgetraenk',
		bohneId,
		angetipptAm: JETZT,
		zustand: 'aktiv'
	});

	expect(tippen('G', bohneId, 'espresso')).toEqual({
		ergebnis: 'besetzt',
		bestellung: milchgetraenk
	});
	expect(rezept({ kuerzel: 'G', bohneId, getraenk: 'espresso' })).toBeNull();

	const zweites = bestellt('H', bohneId, 'espresso');
	expect(offen()).toEqual({
		G: [],
		H: [
			[milchgetraenk.id, 'nachtragen'],
			[zweites.id, 'aktiv']
		]
	});
	expect(tippen('G', bohneId, 'espresso', { uebernehmen: milchgetraenk.id })).toEqual({
		ergebnis: 'besetzt',
		bestellung: zweites
	});
	expect(rezept({ kuerzel: 'G', bohneId, getraenk: 'espresso' })).toBeNull();

	const espresso = bestellt('G', bohneId, 'espresso', { uebernehmen: zweites.id });
	const alleWarten = [
		[milchgetraenk.id, 'nachtragen'],
		[zweites.id, 'nachtragen']
	];
	expect(offen()).toEqual({ G: [[espresso.id, 'aktiv']], H: alleWarten });

	const alteVersion = espresso.rezeptversionId;
	const neueVersion = neueBeste(alteVersion);
	const spaeter = { jetzt: nach(MINUTE) };
	expect(bestellt('G', bohneId, 'espresso', spaeter)).toEqual({
		...espresso,
		rezeptversionId: neueVersion
	});
	expect(bestellt('G', bohneId, 'espresso', { ...spaeter, rezeptversionId: alteVersion })).toEqual(
		espresso
	);
	expect(offen()).toEqual({ G: [[espresso.id, 'aktiv']], H: alleWarten });
	expect(() => tippen('G', bohneId, 'milchgetraenk', { rezeptversionId: alteVersion })).toThrow(
		String(alteVersion)
	);
});

test('nach einem Neustart ist die Bestellung noch aktiv und blockiert die andere Person', async () => {
	const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	try {
		const pfad = join(ordner, 'bohnzo.sqlite');
		await datenbankStarten(pfad);
		const { bohneId } = offeneBohne();
		const bestellung = bestellt('H', bohneId, 'espresso');
		datenbank().close();

		await datenbankStarten(pfad);
		expect(offen()).toEqual({ G: [], H: [[bestellung.id, 'aktiv']] });
		expect(tippen('G', bohneId, 'espresso')).toEqual({ ergebnis: 'besetzt', bestellung });
	} finally {
		datenbank().close();
		rmSync(ordner, { recursive: true });
	}
});

test('eine Bestellung gibt die Maschine nach 30 Minuten frei und verfällt nach 48 Stunden', () => {
	const { bohneId } = offeneBohne();
	const { id } = bestellt('H', bohneId, 'espresso');
	const beiHelena = (alter: number) => offen(nach(alter)).H;

	expect(beiHelena(48 * STUNDE + 1)).toEqual([]);
	expect(beiHelena(48 * STUNDE)).toEqual([[id, 'nachtragen']]);
	expect(beiHelena(30 * MINUTE)).toEqual([[id, 'nachtragen']]);
	expect(beiHelena(30 * MINUTE - 1)).toEqual([[id, 'aktiv']]);

	expect(tippen('G', bohneId, 'espresso', { jetzt: nach(30 * MINUTE - 1) }).ergebnis).toBe(
		'besetzt'
	);
	const giangs = bestellt('G', bohneId, 'espresso', { jetzt: nach(30 * MINUTE) });
	expect(offen(nach(30 * MINUTE))).toEqual({
		G: [[giangs.id, 'aktiv']],
		H: [[id, 'nachtragen']]
	});

	const nachTagen = nach(5 * 24 * STUNDE);
	expect(offen(nachTagen)).toEqual({ G: [], H: [] });
	expect(bestellungBeenden({ bestellungId: giangs.id, jetzt: nachTagen })).toBe('verfallen');
	const neue = bestellt('H', bohneId, 'espresso', { jetzt: nachTagen });
	expect(offen(nachTagen)).toEqual({ G: [], H: [[neue.id, 'aktiv']] });
});

test('„Gab keinen“ beendet die aktive und jede wartende Bestellung, sonst keine', () => {
	const { bohneId } = offeneBohne();
	const beenden = (bestellungId: number) => bestellungBeenden({ bestellungId, jetzt: JETZT });
	const milchgetraenk = bestellt('H', bohneId, 'milchgetraenk');
	const zweites = bestellt('H', bohneId, 'espresso');

	expect(beenden(zweites.id)).toBe('gab-keinen');
	const giangs = bestellt('G', bohneId, 'espresso');
	expect(beenden(milchgetraenk.id)).toBe('gab-keinen');
	expect(offen()).toEqual({ G: [[giangs.id, 'aktiv']], H: [] });

	const { rezeptversionId, packungId } = giangs;
	shotEintragen({
		...VON_HAND,
		id: 'hand',
		bestellungId: giangs.id,
		rezeptversionId,
		packungId,
		zeitpunkt: JETZT,
		jetzt: JETZT
	});
	expect(beenden(giangs.id)).toBe('shot');
	expect(() => beenden(999)).toThrow('999');
});

test('wird die Packung leer gemeldet, läuft die Bestellung weiter, und ihr Shot zählt', () => {
	const letzterKaffee = () => {
		const { bohneId, packungId } = offeneBohne();
		const bestellung = bestellt('G', bohneId, 'espresso');
		packungLeer({ packungId, jetzt: nach(MINUTE) });
		expect(offen(nach(MINUTE)).G).toEqual([[bestellung.id, 'aktiv']]);
		return bestellung;
	};

	const { id: bestellungId, bohneId, packungId, rezeptversionId } = letzterKaffee();
	const fertig = nach(2 * MINUTE);
	const shot = { ...VON_HAND, bestellungId, packungId, rezeptversionId, zeitpunkt: fertig };
	expect(shotEintragen({ ...shot, id: 'letzter', jetzt: fertig }).ergebnis).toBe('gespeichert');
	expect(offen(fertig).G).toEqual([]);
	expect(rezeptLesen('G', bohneId, 'espresso').vergleichsShot?.id).toBe('letzter');

	const verdraengte = letzterKaffee();
	const neue = bestellt('G', offeneBohne().bohneId, 'espresso', { jetzt: fertig });
	expect(offen(fertig).G).toEqual([
		[verdraengte.id, 'nachtragen'],
		[neue.id, 'aktiv']
	]);
});
