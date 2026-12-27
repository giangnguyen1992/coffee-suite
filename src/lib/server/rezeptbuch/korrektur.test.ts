import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	duell,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezeptversionen,
	shot,
	shotAendern,
	verlauf
} from './index';
import { eingemahlen, mitTipps, spaeter, urteil } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type Korrektur = Omit<Parameters<typeof shotAendern>[0], 'id' | 'jetzt'>;

const vonAuf = <Wert>(vorher: Wert, nachher: Wert) => ({ vorher, nachher });
const VORSCHLAG_WEG = vonAuf(true, false);

const korrigieren = (id: string, werte: Korrektur) =>
	shotAendern({ id, ...werte, jetzt: spaeter() });

test('jeder Wert lässt sich einzeln ändern, Unerlaubtes ändert nichts', () => {
	const { giang } = eingemahlen();
	const vonDerWaage = {
		ertrag: 35.6,
		laufzeit: 11.8,
		sekundenDisplay: 20,
		mahlgrad: 20,
		werteVon: 'waage',
		kurve: [
			[0, 0],
			[11_800, 356]
		]
	} as const;
	const gemessener = () =>
		giang.trinken(undefined, {
			...vonDerWaage,
			kurve: [
				[0, 0],
				[11_800, 356]
			]
		});

	const aenderungen = [
		[{ ertrag: 36.4 }, 'hand'],
		[{ laufzeit: 300 }, 'hand'],
		[{ sekundenDisplay: 0.1 }, 'waage'],
		[{ mahlgrad: 0 }, 'waage'],
		[{ mahlgrad: 19.5 }, 'waage'],
		[{ ertrag: 35.6, laufzeit: 11.8 }, 'waage']
	] as const;
	for (const [werte, werteVon] of aenderungen) {
		const id = gemessener();
		shotAendern({ id, verunglueckt: true });
		const vorher = shot(id);
		expect(vorher).toMatchObject(vonDerWaage);
		korrigieren(id, werte);
		expect(shot(id), JSON.stringify(werte)).toEqual({ ...vorher, ...werte, werteVon });
	}

	const id = gemessener();
	const vorher = shot(id);
	const unerlaubt = {
		ertrag: [0, 200.1, 35.65, null],
		laufzeit: [0, 300.1, 11.85, null],
		sekundenDisplay: [0, 300.1, 20.05, null],
		mahlgrad: [-0.5, 100.5, 19.3, null]
	};
	for (const [feld, werte] of Object.entries(unerlaubt)) {
		for (const wert of werte) {
			const falsch = { keinShot: true, ertrag: 30, [feld]: wert } as Korrektur;
			expect(() => korrigieren(id, falsch), `${feld} ${wert}`).toThrow();
			expect(shot(id)).toEqual(vorher);
		}
	}
});

test('eine Korrektur rechnet Tipp, Hinweise und übliche Laufzeit neu, Entschiedenes bleibt', () => {
	const imTipp = mitTipps();
	imTipp.regeln(-1, 0);
	const tipp = imTipp.tipp();
	expect(tipp).toMatchObject({ art: 'tipp' });
	const { ertrag } = imTipp.stand().beste;
	expect(korrigieren(imTipp.erster, { ertrag: 24 })).toMatchObject({
		ueblicheLaufzeit: vonAuf({ laufzeit: 30, ertrag }, { laufzeit: 30, ertrag: 24 })
	});
	expect(imTipp.stand()).toMatchObject({
		tipp: null,
		mengenhinweis: { shotId: imTipp.erster, menge: 'zu-wenig' }
	});
	korrigieren(imTipp.erster, { ertrag });
	expect(imTipp.stand()).toMatchObject({ tipp, mengenhinweis: null });

	const { giang, helena, bohneId, erster } = eingemahlen();
	const auffaelligIm = (id: string) => verlauf().find((eintrag) => eintrag.id === id)?.auffaellig;
	const zweiter = giang.trinken();
	expect(korrigieren(zweiter, { laufzeit: 10 }).ueblicheLaufzeit).toBeNull();
	expect(auffaelligIm(zweiter)).toBe('zu-schnell');
	korrigieren(erster, { laufzeit: 12 });
	expect(giang.stand().beste.ueblicheLaufzeit?.laufzeit).toBe(12);
	expect(auffaelligIm(zweiter)).toBeNull();
	for (const id of [erster, zweiter]) korrigieren(id, { laufzeit: 30 });

	const [neue, andere] = [giang.versuch(17), giang.versuch(19)];
	giang.trinken(neue);
	const sieger = giang.trinken(neue);
	urteil(sieger, 'besser');
	giang.trinken(andere);
	const offener = giang.trinken(andere);
	const entschiedenes = () => {
		const { beste, packung } = giang.stand();
		return {
			beste: beste.id,
			packung,
			duelle: [sieger, offener].map((id) => duell(id, spaeter())),
			mahlgrade: rezeptversionen({ kuerzel: 'G', bohneId, getraenk: 'milchgetraenk' }).map(
				(version) => version.mahlgrad
			),
			vonHelena: helena.stand().beste.mahlgrad
		};
	};
	const andereShots = (id: string) =>
		verlauf().flatMap((eintrag) => (eintrag.id === id ? [] : [eintrag.mahlgrad]));
	const vorher = entschiedenes();
	expect(vorher.duelle).toMatchObject([
		{ urteil: 'besser', folge: 'neue-beste' },
		{ zustand: 'offen', zaehlt: true }
	]);
	for (const id of [erster, sieger, offener]) {
		const mahlgrade = andereShots(id);
		korrigieren(id, { ertrag: 20, laufzeit: 80, mahlgrad: 12.5 });
		expect(entschiedenes(), id).toEqual(vorher);
		expect(andereShots(id), id).toEqual(mahlgrade);
		if (id !== erster) expect(auffaelligIm(id), id).toBeNull();
	}
});

test('ein offener Vorschlag endet, sobald eine Korrektur ihm die Grundlage nimmt', () => {
	const mitVorschlag = () => {
		const lage = eingemahlen();
		const { giang, helena } = lage;
		const mitZeit = (laufzeit: number) => giang.shot(laufzeit, { ertrag: 32.4 }).id;
		const vonHelena = helena.trinken();
		const [davor, ausloeser] = [mitZeit(23), mitZeit(23)];
		expect(giang.striche()).toBe(-1);
		return { ...lage, vonHelena, davor, ausloeser };
	};
	type Lage = ReturnType<typeof mitVorschlag>;

	const faelle: [string, keyof Lage & ('ausloeser' | 'davor' | 'erster'), Korrektur, boolean][] = [
		['Zeit passt', 'ausloeser', { laufzeit: 30 }, true],
		['Menge passt zur Zeit', 'ausloeser', { ertrag: 25 }, true],
		['andere Richtung', 'ausloeser', { laufzeit: 45 }, true],
		['andere Striche', 'ausloeser', { laufzeit: 15 }, true],
		['anderer Mahlgrad', 'ausloeser', { mahlgrad: 21 }, true],
		['davor passte es', 'davor', { laufzeit: 30 }, true],
		['davor war die andere Richtung', 'davor', { laufzeit: 45 }, true],
		['davor lief es mit anderem Mahlgrad', 'davor', { mahlgrad: 21 }, true],
		['übliche Laufzeit näher dran', 'erster', { laufzeit: 25 }, true],
		['immer noch zu schnell', 'ausloeser', { laufzeit: 22 }, false],
		['derselbe Wert', 'ausloeser', { laufzeit: 23 }, false],
		['nur das Display', 'ausloeser', { sekundenDisplay: 40 }, false],
		['davor immer noch zu schnell', 'davor', { laufzeit: 22 }, false],
		['übliche Laufzeit kaum anders', 'erster', { laufzeit: 31 }, false]
	];
	for (const [fall, wer, werte, endet] of faelle) {
		const lage = mitVorschlag();
		const { vorschlag } = lage.giang.packung();
		const { vorschlagOffen } = korrigieren(lage[wer], werte);
		expect(vorschlagOffen, fall).toEqual(endet ? VORSCHLAG_WEG : null);
		expect(lage.giang.packung().vorschlag, fall).toEqual(endet ? null : vorschlag);
	}

	const fremd = mitVorschlag();
	expect(korrigieren(fremd.vonHelena, { ertrag: 20, laufzeit: 80, mahlgrad: 12 })).toMatchObject({
		vorschlagOffen: null
	});
	expect(fremd.giang.striche()).toBe(-1);

	for (const wer of ['ausloeser', 'davor'] as const) {
		for (const { laufzeit, bleibt } of [
			{ laufzeit: 30, bleibt: false },
			{ laufzeit: 22, bleibt: wer === 'davor' }
		]) {
			const lage = mitVorschlag();
			shotAendern({ id: lage.ausloeser, keinShot: true });
			expect(korrigieren(lage[wer], { laufzeit }).vorschlagOffen).toBeNull();
			shotAendern({ id: lage.ausloeser, keinShot: false });
			expect(lage.giang.striche(), `${wer} ${laufzeit} s`).toBe(bleibt ? -1 : null);
		}
	}

	const nachgekauft = eingemahlen();
	packungLeer({ packungId: nachgekauft.packungId, jetzt: spaeter() });
	const packungId = packungSpeichern({ bohneId: nachgekauft.bohneId, jetzt: spaeter() });
	packungOeffnen({ packungId, jetzt: spaeter() });
	nachgekauft.giang.shot(23, { ertrag: 32.4 });
	expect(nachgekauft.giang.striche()).toBe(-1);
	expect(korrigieren(nachgekauft.erster, { laufzeit: 24 }).vorschlagOffen).toEqual(VORSCHLAG_WEG);
	expect(nachgekauft.giang.striche()).toBeNull();
});
