import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import { packungOeffnen, packungSpeichern } from './index';
import {
	besteWechseln,
	JETZT,
	leeren,
	neueBeste,
	offeneBohne,
	rezeptAn,
	spaeter
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

function dreiRezepte() {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { abstand: 4 });
	const helena = rezeptAn('H', bohneId, { abstand: -2 });
	const ungetrunken = rezeptAn('H', bohneId, { getraenk: 'espresso', abstand: 1.5 });
	giang.stellen(24);
	giang.passtSo();
	return {
		giang,
		helena,
		mahlgrade: () => [giang, helena, ungetrunken].map((rezept) => rezept.mahlgrad())
	};
}

test('beim Mitrücken ändern sich alle Rezepte der Bohne um gleich viele Striche, auch zurück', () => {
	const andere = dreiRezepte();
	const { giang, helena, mahlgrade } = dreiRezepte();
	expect(mahlgrade()).toEqual([24, 18, 21.5]);
	for (const laufzeit of [30, 20, 20]) giang.shot(laufzeit);
	expect(helena.packung().vorschlag).toMatchObject({ von: 18, auf: 17 });
	expect(mahlgrade()).toEqual([24, 18, 21.5]);

	helena.annehmen();
	expect(mahlgrade()).toEqual([23, 17, 20.5]);
	expect(andere.mahlgrade()).toEqual([24, 18, 21.5]);

	const { aenderungId } = giang.amBildschirm();
	expect(giang.zurueck(aenderungId)).toBe('zurueckgestellt');
	expect(mahlgrade()).toEqual([24, 18, 21.5]);
	expect(giang.packung().letzteAenderung).toMatchObject({ von: 23, auf: 24, grund: 'zurueck' });
	expect(giang.zurueck(aenderungId)).toBe('ueberholt');
	expect(mahlgrade()).toEqual([24, 18, 21.5]);
});

test('eine Änderung an nur einem Rezept lässt alle anderen, wie sie sind', () => {
	const { giang, helena, mahlgrade } = dreiRezepte();
	giang.shot(30);
	helena.shot(30);
	const { beste } = giang.stand();
	neueBeste(beste.id, { ...beste, abstand: 2 });
	expect(mahlgrade()).toEqual([22, 18, 21.5]);
	giang.shot(45);
	expect(giang.packung().vorschlag).toBeNull();
	expect(giang.stand().beste.ueblicheLaufzeit).toEqual({ laufzeit: 45, ertrag: 36 });

	expect(giang.stellen(20)).toBe('nur-dieses-rezept');
	helena.shot(20);
	helena.shot(20);
	expect(giang.stellen(20, { vorschlagId: null })).toBe('ueberholt');
	expect(mahlgrade()).toEqual([22, 18, 21.5]);
	expect(giang.striche()).toBe(-1);
});

test('ein anderer Wert als vorgeschlagen rückt alle um den Unterschied zum eingestellten', () => {
	const { giang, helena, mahlgrade } = dreiRezepte();
	for (const laufzeit of [30, 20, 20]) helena.shot(laufzeit);
	expect(helena.packung().vorschlag).toMatchObject({ von: 18, auf: 17 });

	expect(helena.stellen(18)).toBe('unveraendert');
	expect(giang.striche()).toBe(-1);
	expect(helena.stellen(16)).toBe('eingetragen');
	expect(mahlgrade()).toEqual([22, 16, 19.5]);
	expect(giang.packung()).toMatchObject({
		vorschlag: null,
		letzteAenderung: { von: 24, auf: 22, grund: 'vorschlag', kuerzel: 'H' }
	});
});

test('eine ältere Rezeptversion kommt nach dem Mitrücken mit ihrem Mahlgrad samt Mitrücken zurück', () => {
	const giang = rezeptAn('G', offeneBohne().bohneId, { abstand: 1.5 });
	giang.stellen(21.5);
	const aeltere = giang.stand().beste;
	neueBeste(aeltere.id, { ...aeltere, abstand: 4 });
	expect(giang.mahlgrad()).toBe(24);

	expect(giang.stellen(22)).toBe('eingetragen');
	besteWechseln(aeltere.id);
	expect(giang.mahlgrad()).toBe(19.5);
});

test('der erste Mahlgrad einer neuen Bohne ist nur ein Vorschlag, bis ihn jemand einträgt', () => {
	const eingemahlen = (roestgrad: 'hell' | 'dunkel', mahlgrad: number) => {
		const { bohneId } = offeneBohne(roestgrad);
		const rezept = rezeptAn('G', bohneId, { abstand: 3 });
		expect(rezept.stellen(mahlgrad - 1)).toBe('eingetragen');
		rezept.stellen(mahlgrad);
		rezept.passtSo();
		return bohneId;
	};
	const neues = (roestgrad: 'hell' | 'mittel') =>
		rezeptAn('H', offeneBohne(roestgrad).bohneId, { abstand: 1 });

	const allererste = neues('hell');
	expect(allererste.packung()).toMatchObject({ ersterMahlgrad: null, letzteAenderung: null });
	allererste.stellen(30);
	expect(neues('hell').packung().ersterMahlgrad).toBeNull();

	const helle = eingemahlen('hell', 21);
	const dunkle = eingemahlen('dunkel', 18);
	const helles = neues('hell');
	expect(helles.packung().ersterMahlgrad).toEqual({
		mahlgrad: 19,
		bohneId: helle,
		gleicherRoestgrad: true
	});
	expect(neues('mittel').packung().ersterMahlgrad).toEqual({
		mahlgrad: 16,
		bohneId: dunkle,
		gleicherRoestgrad: false
	});

	expect(helles.mahlgrad()).toBeNull();
	expect(helles.stellen(22.5)).toBe('eingetragen');
	expect(helles.mahlgrad()).toBe(22.5);
	expect(helles.packung()).toMatchObject({
		eingemahlen: false,
		ersterMahlgrad: null,
		letzteAenderung: { von: null, auf: 22.5, grund: 'erster', kuerzel: 'H', quelle: 'app' }
	});
});

test('eine nachgekaufte Packung startet, wo die vorige eingemahlen war, sonst bei deren letztem', () => {
	const { bohneId, packungId: alte } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { abstand: 2 });
	giang.stellen(21);
	giang.stellen(22);
	const imSchrank = packungSpeichern({ bohneId, jetzt: JETZT });
	giang.passtSo();
	for (const laufzeit of [30, 20, 20]) giang.shot(laufzeit);
	expect(giang.stellen(20)).toBe('eingetragen');
	const wechseln = () =>
		packungOeffnen({
			packungId: imSchrank,
			andere: [{ packungId: alte, istLeer: true }],
			jetzt: spaeter()
		});
	expect(wechseln()).toBe('geoeffnet');
	expect(giang.mahlgrad()).toBe(22);
	expect(giang.packung()).toMatchObject({
		eingemahlen: false,
		letzteAenderung: { von: 20, auf: 22, grund: 'neue-packung', kuerzel: null }
	});
	expect(() => giang.zurueck()).toThrow('neue-packung');

	giang.stellen(19.5);
	expect(wechseln()).toBe('geoeffnet');
	expect(giang.mahlgrad()).toBe(19.5);

	leeren(imSchrank);
	expect(giang.stand()).toMatchObject({ beste: { mahlgrad: null }, packung: null });
	const neueste = packungSpeichern({ bohneId, jetzt: spaeter() });
	packungOeffnen({ packungId: neueste, jetzt: spaeter() });
	expect(giang.mahlgrad()).toBe(19.5);
});

test('unmögliche Mahlgrade und unbekannte Kennungen werden ganz abgelehnt', () => {
	const giang = rezeptAn('G', offeneBohne().bohneId);
	const fremde = offeneBohne().packungId;
	const falsch = {
		'101': { mahlgrad: 101 },
		'-1': { mahlgrad: -1 },
		'18,3': { mahlgrad: 18.3 },
		'unbekannte Person': { kuerzel: 'X' },
		'unbekannte Rezeptversion': { rezeptversionId: 999 },
		'Packung einer anderen Bohne': { packungId: fremde }
	};
	for (const vorher of [null, 18]) {
		if (vorher !== null) giang.stellen(vorher);
		const stand = giang.stand();
		for (const [fall, werte] of Object.entries(falsch)) {
			expect(() => giang.stellen(20, werte), fall).toThrow();
			expect(giang.stand(), fall).toEqual(stand);
		}
	}
	expect(giang.stellen(20)).toBe('eingetragen');
});
