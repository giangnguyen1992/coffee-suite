import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import { rezeptversion, rezeptversionen } from './index';
import { besteWechseln, JETZT, leeren, neueBeste, offeneBohne, rezeptAn } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

test('jede Rezeptversion lässt sich lesen, mit Zahlen, die für sie selbst fertig sind', () => {
	const { bohneId, packungId } = offeneBohne();
	const wahl = { kuerzel: 'G', bohneId, getraenk: 'espresso' } as const;
	expect(rezeptversionen(wahl)).toEqual([]);
	expect(rezeptversion(1)).toBeNull();

	const giang = rezeptAn('G', bohneId, { getraenk: 'espresso', abstand: 4 });
	const { beste } = giang.stand();
	const versuch = neueBeste(beste.id, { ...beste, dosis: 17, abstand: 2 });
	besteWechseln(beste.id);
	expect(rezeptversion(versuch)).toMatchObject({
		mahlgrad: null,
		packung: { id: packungId, letzteAenderung: null }
	});

	giang.stellen(24);
	giang.passtSo();
	for (const laufzeit of [30, 20, 20]) giang.shot(laufzeit);
	const angaben = {
		...wahl,
		id: versuch,
		nummer: 3,
		vorgaengerId: beste.id,
		herkunft: 'tabelle',
		begruendung: null,
		erwarteteLaufzeit: null,
		angelegtAm: JETZT,
		dosis: 17,
		verhaeltnis: 2,
		temperatur: 92,
		druckverlauf: {
			vorbruehen: { dauer: 5, druck: 3, durchfluss: 4.5 },
			stufen: [{ druck: 9, dauer: 25 }],
			abfall: null
		},
		ertrag: 34,
		mahlgrad: 22,
		ueblicheLaufzeit: null,
		istVersuch: false,
		istBeste: false,
		zurBesten: { grund: 'duell', gewechseltAm: JETZT }
	};
	const { packung, ...gelesene } = rezeptversion(versuch) ?? {};
	expect(gelesene).toEqual(angaben);
	expect(packung).toMatchObject({ vorschlag: { von: 22, auf: 21 }, letzteAenderung: { auf: 22 } });
	expect(giang.packung().vorschlag).toMatchObject({ von: 24, auf: 23 });

	const alle = rezeptversionen(wahl);
	expect(alle.map(({ nummer }) => nummer)).toEqual([3, 2, 1]);
	expect(alle[0]).toEqual(angaben);
	expect(alle[1]).toMatchObject({
		istBeste: true,
		mahlgrad: 24,
		ueblicheLaufzeit: { laufzeit: 30, ertrag: 36 }
	});

	leeren(packungId);
	expect(rezeptversion(versuch)).toEqual({ ...angaben, mahlgrad: null, packung: null });
});
