import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	besteWaehlen,
	type dosisAendern,
	type Mahlgradergebnis,
	rezept,
	rezeptversion,
	rezeptversionen
} from './index';
import {
	bestellt,
	besteWechseln,
	erstesRezept,
	neueBeste,
	offeneBohne,
	rezeptAn,
	spaeter,
	verunglueckt
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const ESPRESSO = { getraenk: 'espresso', abstand: 4 } as const;

function gelesen(id: number) {
	const gelesene = rezeptversion(id);
	if (!gelesene) throw new Error(`Die Rezeptversion ${id} gibt es nicht`);
	return gelesene;
}

function idAus(ergebnis: ReturnType<typeof dosisAendern> | Mahlgradergebnis) {
	if (!('rezeptversionId' in ergebnis)) throw new Error(`Es kam ${ergebnis.ergebnis}`);
	return ergebnis.rezeptversionId;
}

test('eine neue Dosis ergibt eine neue Rezeptversion mit gleichem Verhältnis und Mahlgrad', () => {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, ESPRESSO);
	giang.stellen(24);
	const { beste } = giang.stand();
	expect(beste).toMatchObject({ nummer: 2, dosis: 18, verhaeltnis: 2, ertrag: 36, mahlgrad: 24 });

	const gespeichert = giang.dosieren(17);
	expect(gespeichert.ergebnis).toBe('gespeichert');
	const rezeptversionId = idAus(gespeichert);
	const { temperatur, druckverlauf } = beste;
	expect(rezeptversion(rezeptversionId)).toMatchObject({
		nummer: 3,
		vorgaengerId: beste.id,
		herkunft: 'von-hand',
		begruendung: null,
		dosis: 17,
		verhaeltnis: 2,
		ertrag: 34,
		mahlgrad: 24,
		temperatur,
		druckverlauf,
		istBeste: true,
		zurBesten: { grund: 'von-hand' }
	});
	expect(bestellt('G', bohneId, 'espresso', { rezeptversionId })).toMatchObject({
		rezeptversionId
	});

	const feiner = neueBeste(rezeptversionId, { ...beste, abstand: 2 });
	besteWechseln(beste.id);
	expect(rezeptversion(idAus(giang.dosieren(16, feiner)))).toMatchObject({
		nummer: 5,
		vorgaengerId: feiner,
		ertrag: 32,
		mahlgrad: 22
	});
});

test('gleiche Werte ergeben im selben Rezept nie eine zweite Rezeptversion', () => {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, ESPRESSO);
	giang.stellen(24);
	giang.passtSo();
	const { beste } = giang.stand();
	const nummern = () =>
		rezeptversionen({ kuerzel: 'G', bohneId, getraenk: 'espresso' }).map(({ nummer }) => nummer);

	const rezeptversionId = idAus(giang.dosieren(17));
	expect(giang.dosieren(17)).toEqual({ ergebnis: 'schon-da', rezeptversionId });
	expect(giang.dosieren(18, rezeptversionId)).toEqual({
		ergebnis: 'schon-da',
		rezeptversionId: beste.id
	});
	expect(nummern()).toEqual([3, 2, 1]);

	const eigener = giang.eintragen(22);
	expect(eigener.ergebnis).toBe('nur-dieses-rezept');
	expect(giang.eintragen(22, { rezeptversionId: beste.id })).toEqual(eigener);
	expect(nummern()).toEqual([4, 3, 2, 1]);
});

test('ein eigener Mahlgrad gilt nur für seine Rezeptversion und bekommt eine eigene übliche Laufzeit', () => {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, ESPRESSO);
	const helena = rezeptAn('H', bohneId, ESPRESSO);
	giang.stellen(24);
	giang.passtSo();
	giang.shot(30);
	const vorher = giang.stand().beste;

	const versuchId = idAus(giang.eintragen(22));
	const versuch = () => gelesen(versuchId);
	const ihrer = idAus(helena.eintragen(20, { kuerzel: 'G', quelle: 'claude' }));
	expect(versuch()).toMatchObject({
		kuerzel: 'G',
		nummer: 3,
		vorgaengerId: vorher.id,
		herkunft: 'von-hand',
		dosis: 18,
		mahlgrad: 22,
		istBeste: false
	});
	expect(gelesen(ihrer)).toMatchObject({ kuerzel: 'H', herkunft: 'von-hand-claude', mahlgrad: 20 });
	expect([giang.mahlgrad(), helena.mahlgrad()]).toEqual([24, 20]);

	const mitVersuch = { rezeptversionId: versuchId, mahlgrad: 22 };
	verunglueckt(giang.shot(60, mitVersuch).id);
	expect(versuch().ueblicheLaufzeit).toBeNull();
	giang.shot(45, mitVersuch);
	expect(versuch().ueblicheLaufzeit).toEqual({ laufzeit: 45, ertrag: 36 });
	expect(giang.packung().vorschlag).toBeNull();
	expect(giang.stand().beste).toEqual(vorher);

	for (const laufzeit of [30, 20, 20]) helena.shot(laufzeit);
	expect(helena.annehmen()).toBe('beantwortet');
	expect([giang.mahlgrad(), helena.mahlgrad(), versuch().mahlgrad]).toEqual([23, 19, 21]);
});

test('der erste gültige Shot mit neuer Dosis setzt ihre übliche Laufzeit, ohne Vorschlag', () => {
	const giang = rezeptAn('G', offeneBohne().bohneId, ESPRESSO);
	giang.stellen(24);
	giang.passtSo();
	giang.shot(30);
	giang.shot(60);

	const rezeptversionId = idAus(giang.dosieren(17));
	expect(gelesen(rezeptversionId).ueblicheLaufzeit).toBeNull();
	giang.shot(60, { rezeptversionId, dosis: 17, ertrag: 34 });
	expect(gelesen(rezeptversionId).ueblicheLaufzeit).toEqual({ laufzeit: 60, ertrag: 34 });
	expect(giang.packung().vorschlag).toBeNull();
});

test('jede ältere Rezeptversion lässt sich mit allem, was zu ihr gehört, zur besten machen', () => {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, ESPRESSO);
	giang.stellen(24);
	giang.passtSo();
	giang.shot(30);
	const aeltere = giang.stand().beste.id;
	const eigener = idAus(giang.eintragen(22));
	const duenner = idAus(giang.dosieren(17));
	const waehlen = (rezeptversionId: number, jetzt = spaeter()) =>
		besteWaehlen({ rezeptversionId, jetzt });

	expect(waehlen(eigener)).toBe('gewechselt');
	expect(waehlen(duenner)).toBe('gewechselt');
	expect(giang.stand().beste).toMatchObject({ id: duenner, dosis: 17, ueblicheLaufzeit: null });
	for (const laufzeit of [30, 20, 20]) giang.shot(laufzeit, { ertrag: 34 });
	giang.annehmen();

	const gewechseltAm = spaeter();
	expect(waehlen(aeltere, gewechseltAm)).toBe('gewechselt');
	const wiederBeste = {
		id: aeltere,
		mahlgrad: 23,
		ueblicheLaufzeit: { laufzeit: 30, ertrag: 36 },
		zurBesten: { grund: 'von-hand', gewechseltAm }
	};
	expect(giang.stand().beste).toMatchObject(wiederBeste);
	expect(giang.packung().letzteAenderung).toMatchObject({ von: 24, auf: 23 });
	expect(bestellt('G', bohneId, 'espresso').rezeptversionId).toBe(aeltere);

	expect(waehlen(aeltere)).toBe('unveraendert');
	const alle = rezeptversionen({ kuerzel: 'G', bohneId, getraenk: 'espresso' });
	expect(alle.filter(({ istBeste }) => istBeste)).toMatchObject([wiederBeste]);
	expect(() => waehlen(999)).toThrow('999');
});

test('frühere Rezeptversionen und alle anderen Rezepte bleiben, wie sie waren', () => {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, ESPRESSO);
	giang.stellen(24);
	giang.passtSo();
	giang.shot(30);
	expect(erstesRezept('H', bohneId, 'espresso').startRezeptversionId).toBe(giang.stand().beste.id);
	rezeptAn('G', bohneId, { getraenk: 'milchgetraenk', abstand: 1 }).shot(28);

	const seine = { kuerzel: 'G', bohneId, getraenk: 'espresso' } as const;
	const andere = () =>
		[
			{ ...seine, kuerzel: 'H' },
			{ ...seine, getraenk: 'milchgetraenk' as const }
		].map((wahl) => [rezept(wahl), rezeptversionen(wahl)]);
	const frueher = rezeptversionen(seine);
	const andereFrueher = andere();

	giang.dosieren(17);
	const eigener = idAus(giang.eintragen(22));
	besteWaehlen({ rezeptversionId: eigener, jetzt: spaeter() });

	const [vierte, dritte, ...aeltere] = rezeptversionen(seine);
	expect([vierte?.istBeste, dritte?.dosis]).toEqual([true, 17]);
	expect(aeltere).toEqual(
		frueher.map((davor, stelle) => ({
			...davor,
			istBeste: false,
			zurBesten: aeltere[stelle]?.zurBesten
		}))
	);
	expect(andere()).toEqual(andereFrueher);
});

test('eine Dosis außerhalb von 6 bis 30 g wird mit dem erlaubten Bereich abgelehnt', () => {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, ESPRESSO);
	const alle = () => rezeptversionen({ kuerzel: 'G', bohneId, getraenk: 'espresso' });
	const vorher = alle();
	for (const dosis of [5.9, 30.1]) {
		expect(giang.dosieren(dosis)).toEqual({
			ergebnis: 'ausserhalb-der-grenzen',
			verstoesse: [{ feld: 'dosis', wert: dosis, von: 6, bis: 30 }]
		});
	}
	expect(alle()).toEqual(vorher);

	for (const dosis of [6, 30]) expect(giang.dosieren(dosis).ergebnis).toBe('gespeichert');
	expect(alle().map(({ dosis }) => dosis)).toEqual([30, 6, 18, 18]);
});
