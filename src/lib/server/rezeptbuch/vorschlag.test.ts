import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { MINUTE } from '#lib/dauer.ts';
import { datenbank, datenbankStarten } from '../datenbank';
import { mitrueckenVorschlagen, packungOeffnen, packungSpeichern } from './index';
import {
	besteWechseln,
	leeren,
	MUTIG,
	neueBeste,
	offeneBohne,
	rezeptAn,
	spaeter,
	verunglueckt
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

function neuePackung() {
	const { bohneId, packungId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { abstand: 2 });
	giang.stellen(20);
	return { bohneId, packungId, giang };
}

function eingemahlenePackung() {
	const { bohneId, packungId, giang } = neuePackung();
	const helena = rezeptAn('H', bohneId, { abstand: -2 });
	giang.passtSo();
	giang.shot(30);
	helena.shot(30);
	return { bohneId, packungId, giang, helena };
}

function nachgekauftePackung() {
	const { bohneId, packungId: alte, giang, helena } = eingemahlenePackung();
	leeren(alte);
	const packungId = packungSpeichern({ bohneId, jetzt: spaeter() });
	packungOeffnen({ packungId, jetzt: spaeter() });
	return { bohneId, alte, giang, helena };
}

const EINGEMAHLEN = { eingemahlen: true, vorschlag: null };
const vorgeschlagen = (auf: number, begruendung: 'zu-schnell' | 'zu-langsam', shotId: string) => ({
	eingemahlen: false,
	vorschlag: { von: 20, auf, begruendung, herkunft: 'app', shotId }
});

test('mit üblicher Laufzeit passen höchstens 20 % daneben, umgerechnet auf den Ertrag', () => {
	const faelle = [
		[36, 24, 36],
		[18, 12, 18]
	] as const;
	for (const [ertrag, kuerzeste, laengste] of faelle) {
		for (const laufzeit of [kuerzeste, laengste]) {
			const { giang } = nachgekauftePackung();
			giang.shot(laufzeit, { ertrag });
			expect(giang.packung(), `${laufzeit} s`).toMatchObject(EINGEMAHLEN);
			expect(giang.stand().beste.ueblicheLaufzeit).toEqual({ laufzeit, ertrag });
		}
		const schnell = nachgekauftePackung().giang;
		const { id: zuSchnell } = schnell.shot(kuerzeste - 0.1, { ertrag });
		expect(schnell.packung()).toMatchObject(vorgeschlagen(19, 'zu-schnell', zuSchnell));
		const langsam = nachgekauftePackung().giang;
		const { id: zuLangsam } = langsam.shot(laengste + 0.1, { ertrag });
		expect(langsam.packung()).toMatchObject(vorgeschlagen(21, 'zu-langsam', zuLangsam));
	}
});

test('ohne übliche Laufzeit passen beim Einmahlen 9 bis 20 s auf 36 g', () => {
	const passende = [
		[9, 36],
		[20, 36],
		[11.8, 35.6],
		[10.3, 36.8]
	] as const;
	for (const [laufzeit, ertrag] of passende) {
		const { giang } = neuePackung();
		giang.shot(laufzeit, { ertrag });
		expect(giang.packung(), `${laufzeit} s`).toMatchObject(EINGEMAHLEN);
		expect(giang.stand().beste.ueblicheLaufzeit).toEqual({ laufzeit, ertrag });
	}
	const unpassende = [
		[8.9, 36, 19, 'zu-schnell'],
		[7.8, 44, 19, 'zu-schnell'],
		[5.4, 36, 18, 'zu-schnell'],
		[20.1, 36, 21, 'zu-langsam'],
		[28, 36, 22, 'zu-langsam']
	] as const;
	for (const [laufzeit, ertrag, auf, begruendung] of unpassende) {
		const { giang } = neuePackung();
		const { id } = giang.shot(laufzeit, { ertrag });
		expect(giang.packung()).toMatchObject(vorgeschlagen(auf, begruendung, id));
		expect(giang.stand().beste.ueblicheLaufzeit).toBeNull();
	}
});

test('ohne Waage und übliche Laufzeit beendet nur „Passt so“ das Einmahlen', () => {
	const { bohneId, giang } = neuePackung();
	const helena = rezeptAn('H', bohneId);
	for (const sekundenDisplay of [12, 60]) giang.shot(null, { sekundenDisplay });
	expect(giang.packung()).toMatchObject({ eingemahlen: false, vorschlag: null });

	const { aenderungId } = giang.amBildschirm();
	helena.stellen(17);
	expect(giang.passtSo({ aenderungId })).toBe('ueberholt');
	expect(giang.packung().eingemahlen).toBe(false);
	expect(giang.passtSo()).toBe('beantwortet');
	expect(giang.packung()).toMatchObject(EINGEMAHLEN);
	expect(giang.stand().beste.ueblicheLaufzeit).toBeNull();
	expect(helena.passtSo()).toBe('ueberholt');

	giang.shot(45);
	expect(giang.packung()).toMatchObject(EINGEMAHLEN);
	expect(giang.stand().beste.ueblicheLaufzeit).toEqual({ laufzeit: 45, ertrag: 36 });
});

test('neue Packung: sofort ein Vorschlag, eingemahlen: erst nach zwei gleichen Abweichungen', () => {
	const neue = nachgekauftePackung().giang;
	neue.shot(20);
	expect(neue.striche()).toBe(-1);
	neue.annehmen();
	neue.zurueck();
	neue.passtSo();
	neue.shot(20);
	expect(neue.packung()).toMatchObject(EINGEMAHLEN);
	neue.shot(20);
	expect(neue.striche()).toBe(-1);

	const { bohneId, giang, helena } = eingemahlenePackung();
	for (const laufzeit of [20, 40, 20]) {
		giang.shot(laufzeit);
		expect(giang.striche(), `${laufzeit} s`).toBeNull();
	}
	rezeptAn('H', bohneId, { getraenk: 'espresso' }).shot(45);
	expect(giang.striche()).toBeNull();
	const { id } = helena.shot(20);
	expect(giang.packung().vorschlag).toMatchObject({ shotId: id, von: 20, auf: 19 });

	const stufen = [
		[20, 18.1, -1],
		[20, 18, -2],
		[40, 41.9, 1],
		[40, 42, 2]
	] as const;
	for (const [erster, zweiter, striche] of stufen) {
		const packung = eingemahlenePackung();
		packung.giang.shot(erster);
		packung.giang.shot(zweiter);
		expect(packung.giang.striche(), `${zweiter} s`).toBe(striche);
	}
});

test('nach dem Verstellen kommt der nächste Vorschlag sofort, bis wieder einer gepasst hat', () => {
	const { giang, helena } = eingemahlenePackung();
	giang.shot(20);
	giang.shot(20);
	expect(giang.annehmen()).toBe('beantwortet');
	helena.shot(20);
	expect(giang.striche()).toBe(-1);
	giang.annehmen();
	expect(giang.mahlgrad()).toBe(18);

	giang.shot(28);
	expect(giang.stand().beste.ueblicheLaufzeit).toEqual({ laufzeit: 28, ertrag: 36 });
	giang.shot(30);
	expect(giang.stand().beste.ueblicheLaufzeit).toEqual({ laufzeit: 28, ertrag: 36 });
	giang.shot(20);
	expect(giang.striche()).toBeNull();
	giang.shot(20);
	expect(giang.striche()).toBe(-1);

	giang.annehmen();
	giang.shot(45);
	expect(giang.striche()).toBe(2);
	giang.passtSo();
	giang.shot(30);
	expect(giang.striche()).toBeNull();
	giang.shot(30);
	expect(giang.striche()).toBe(-1);
});

test('ein Versuch verändert die übliche Laufzeit der besten Rezeptversion nicht', () => {
	const { giang } = eingemahlenePackung();
	const laufzeit = () => giang.stand().beste.ueblicheLaufzeit?.laufzeit;
	const { beste } = giang.stand();
	const versuch = neueBeste(beste.id, { ...beste, abstand: 0 });
	besteWechseln(beste.id);

	giang.shot(45, { rezeptversionId: versuch, mahlgrad: 18 });
	giang.shot(30);
	giang.shot(30);
	expect(giang.packung()).toMatchObject(EINGEMAHLEN);
	expect(laufzeit()).toBe(30);

	besteWechseln(versuch);
	expect(laufzeit()).toBe(45);
	giang.shot(45);
	giang.shot(45);
	expect(giang.packung()).toMatchObject(EINGEMAHLEN);
	besteWechseln(beste.id);
	expect(laufzeit()).toBe(30);

	neueBeste(versuch, { ...beste, abstand: 2, temperatur: 94 });
	expect(laufzeit()).toBe(30);
	for (const anders of [{ dosis: 17 }, { druckverlauf: MUTIG.druckverlauf }]) {
		neueBeste(giang.stand().beste.id, { ...beste, abstand: 2, ...anders });
		expect(laufzeit()).toBeUndefined();
	}
});

test('höchstens ein Vorschlag ist offen, bis er angenommen, abgelehnt oder erledigt ist', () => {
	const { giang, helena } = nachgekauftePackung();
	giang.shot(20);
	const erster = giang.amBildschirm();
	giang.shot(45);
	const zweiter = giang.packung().vorschlag;
	expect(zweiter).toMatchObject({ von: 20, auf: 22, begruendung: 'zu-langsam' });
	expect(zweiter?.id).not.toBe(erster.vorschlagId);

	const stand = giang.stand();
	for (const antworten of [giang.annehmen, giang.passtSo, helena.annehmen, helena.passtSo]) {
		expect(antworten({ vorschlagId: erster.vorschlagId })).toBe('ueberholt');
	}
	expect(giang.passtSo({ vorschlagId: null })).toBe('ueberholt');
	expect(() => giang.annehmen({ vorschlagId: null })).toThrow('Vorschlag');
	expect(() => giang.passtSo({ vorschlagId: 999 })).toThrow('999');
	expect(giang.stand()).toEqual(stand);

	expect(helena.annehmen()).toBe('beantwortet');
	expect(giang.packung()).toMatchObject({
		eingemahlen: false,
		vorschlag: null,
		letzteAenderung: { von: 20, auf: 22, grund: 'vorschlag', kuerzel: 'H' }
	});

	giang.shot(20);
	expect(giang.striche()).toBe(-1);
	helena.shot(30);
	expect(giang.packung()).toMatchObject(EINGEMAHLEN);

	const { giang: abgelehnt } = nachgekauftePackung();
	abgelehnt.shot(20);
	expect(abgelehnt.passtSo()).toBe('beantwortet');
	expect(abgelehnt.packung()).toMatchObject(EINGEMAHLEN);
	expect(abgelehnt.stand().beste).toMatchObject({
		mahlgrad: 20,
		ueblicheLaufzeit: { laufzeit: 20, ertrag: 36 }
	});
	abgelehnt.shot(20);
	abgelehnt.shot(15);
	expect(abgelehnt.packung()).toMatchObject(EINGEMAHLEN);
	abgelehnt.shot(15);
	expect(abgelehnt.striche()).toBe(-1);
});

test('verunglückte, verspätete, alte, fremde und doppelte Shots ändern nichts am Mahlgrad', () => {
	const { bohneId, alte, giang, helena } = nachgekauftePackung();
	const espresso = rezeptAn('H', bohneId, { getraenk: 'espresso' });
	giang.stellen(21);
	giang.shot(30);
	expect(giang.stellen(20)).toBe('nur-dieses-rezept');
	giang.shot(20);
	giang.shot(20);
	giang.annehmen();
	giang.shot(30);
	helena.shot(30);
	expect(giang.mahlgrad()).toBe(20);

	const nichtsGeaendert = (fall: string) => {
		expect(giang.packung(), fall).toMatchObject({ ...EINGEMAHLEN, letzteAenderung: { auf: 20 } });
		expect(giang.stand().beste.ueblicheLaufzeit, fall).toEqual({ laufzeit: 30, ertrag: 36 });
	};
	const vorher = spaeter();
	verunglueckt(giang.shot(20).id);
	const einmal = giang.shot(20);
	nichtsGeaendert('verunglückt');
	helena.shot(20, { zeitpunkt: new Date(vorher.getTime() + MINUTE / 2) });
	nichtsGeaendert('zu spät nachgetragen');
	helena.shot(20, { mahlgrad: 17 });
	nichtsGeaendert('Mahlgrad von vor dem Mitrücken');
	espresso.shot(30, { packungId: alte });
	expect(espresso.stand().beste.ueblicheLaufzeit).toBeNull();
	nichtsGeaendert('aus der leeren Packung');
	giang.shot(20, { id: einmal.id });
	nichtsGeaendert('zweimal geschickt');

	helena.shot(20);
	expect(giang.striche()).toBe(-1);
});

function vonClaudeVorgeschlagen(striche: number) {
	const packung = eingemahlenePackung();
	const { bohneId } = packung;
	packung.giang.shot(45);
	packung.giang.shot(45);
	expect(packung.giang.packung().vorschlag).toMatchObject({ herkunft: 'app', auf: 22 });
	const begruendung = 'Die Bohne ist gealtert';
	const abgelegt = mitrueckenVorschlagen({ bohneId, striche, begruendung, jetzt: spaeter() });
	const mahlgrade = () => [packung.giang.mahlgrad(), packung.helena.mahlgrad()];
	return { ...packung, abgelegt, begruendung, mahlgrade };
}

test('Claudes Vorschlag zum Mitrücken ersetzt den der App und gilt erst, wenn ihn jemand annimmt', () => {
	const { giang, abgelegt, begruendung, mahlgrade } = vonClaudeVorgeschlagen(-1.5);
	expect(abgelegt).toEqual({
		ergebnis: 'gespeichert',
		betroffene: [
			{ kuerzel: 'G', getraenk: 'milchgetraenk', von: 20, auf: 18.5 },
			{ kuerzel: 'H', getraenk: 'milchgetraenk', von: 16, auf: 14.5 }
		]
	});
	expect(giang.packung().vorschlag).toMatchObject({
		herkunft: 'claude',
		begruendung,
		shotId: null,
		von: 20,
		auf: 18.5
	});
	expect(mahlgrade()).toEqual([20, 16]);
	expect(giang.annehmen()).toBe('beantwortet');
	expect(mahlgrade()).toEqual([18.5, 14.5]);
	expect(giang.packung().vorschlag).toBeNull();

	const abgelehnter = vonClaudeVorgeschlagen(-1);
	expect(abgelehnter.giang.passtSo()).toBe('beantwortet');
	expect(abgelehnter.giang.packung().vorschlag).toBeNull();
	expect(abgelehnter.mahlgrade()).toEqual([20, 16]);

	for (const [striche, laufzeit, danach] of [
		[-1, 20, 'claude'],
		[1, 45, 'claude'],
		[-1, 30, undefined],
		[-1, 45, 'app'],
		[1, 20, undefined]
	] as const) {
		const { giang: trinkender } = vonClaudeVorgeschlagen(striche);
		trinkender.shot(laufzeit);
		const { vorschlag } = trinkender.packung();
		expect(vorschlag?.herkunft, `${striche} Striche, ${laufzeit} s`).toBe(danach);
	}
});
