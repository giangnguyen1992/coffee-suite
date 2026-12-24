import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	besteWaehlen,
	duell,
	duelle,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	shot,
	shotAendern,
	type shotEintragen,
	ueberblick,
	urteilen
} from './index';
import { offeneBohne, rezeptAn, spaeter, STUNDE, verunglueckt } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type Urteil = Parameters<typeof urteilen>[0]['urteil'];
type Anders = Partial<Parameters<typeof shotEintragen>[0]>;

function mitDuellen(kuerzel: string, bohneId: number, wahl?: Parameters<typeof rezeptAn>[2]) {
	const person = rezeptAn(kuerzel, bohneId, wahl);
	return {
		...person,
		versuch: (dosis: number) => {
			const ergebnis = person.dosieren(dosis);
			if (!('rezeptversionId' in ergebnis)) throw new Error(`Es kam ${ergebnis.ergebnis}`);
			return ergebnis.rezeptversionId;
		},
		trinken: (rezeptversionId = person.stand().beste.id, anders: Anders = {}) =>
			person.shot(30, { rezeptversionId, ...anders }).id,
		besteId: () => person.stand().beste.id,
		waehlen: (rezeptversionId: number) => besteWaehlen({ rezeptversionId, jetzt: spaeter() })
	};
}

function nichtEingemahlen() {
	const { bohneId, packungId } = offeneBohne();
	const giang = mitDuellen('G', bohneId);
	giang.stellen(20);
	return { bohneId, packungId, giang };
}

function eingemahlen() {
	const { bohneId, packungId, giang } = nichtEingemahlen();
	const helena = mitDuellen('H', bohneId);
	giang.passtSo();
	return { bohneId, packungId, giang, helena, alte: giang.besteId(), erster: giang.trinken() };
}

const ZAEHLT = { zaehlt: true, zaehltGrund: 'vergleich-passt' };

const urteil = (shotId: string, antwort: Urteil, jetzt = spaeter()) =>
	urteilen({ shotId, urteil: antwort, quelle: 'app', jetzt });

test('der Vergleichs-Shot ist der jüngste gültige der besten und steht mit dem Speichern fest', () => {
	const { giang } = eingemahlen();
	const zweiter = giang.trinken();
	verunglueckt(giang.trinken());
	const neuer = giang.trinken(giang.versuch(17));
	const festgelegt = { vergleichsShotId: zweiter, ...ZAEHLT };
	expect(duell(neuer, spaeter())).toMatchObject(festgelegt);

	const wiederholter = giang.trinken();
	expect(duell(wiederholter, spaeter())).toBeNull();
	expect(duell(neuer, spaeter())).toMatchObject(festgelegt);
	expect(giang.stand().vergleichsShot?.id).toBe(wiederholter);

	const nachgereichter = giang.trinken(giang.versuch(19), { zeitpunkt: shot(neuer)?.zeitpunkt });
	expect(shot(nachgereichter)?.nurVerlauf).toBe(true);
	expect(duell(nachgereichter, spaeter())).toBeNull();
});

test('nur „besser“ löst die beste ab, ein unentschiedenes Duell kommt nochmal dran', () => {
	const faelle = [
		['besser', 'neue-beste', null],
		['gleich', 'beste-bleibt', null],
		['schlechter', 'beste-bleibt', null],
		['weiss-nicht-mehr', 'nochmal', 'nochmal']
	] as const;
	for (const [antwort, folge, grund] of faelle) {
		const { giang, alte, erster } = eingemahlen();
		const neue = giang.versuch(17);
		const shotId = giang.trinken(neue);
		expect(giang.stand().alsNaechstes, 'offen').toBeNull();

		const ergebnis = urteil(shotId, antwort);
		expect(ergebnis, antwort).toMatchObject({
			ergebnis: 'gespeichert',
			duell: { shotId, urteil: antwort, folge }
		});
		const { beste, alsNaechstes } = giang.stand();
		expect(beste.id, antwort).toBe(antwort === 'besser' ? neue : alte);
		if (antwort === 'besser') expect(beste.zurBesten?.grund).toBe('duell');
		expect(alsNaechstes, antwort).toEqual(grund && { rezeptversionId: neue, grund });
		expect(() => urteil(erster, antwort)).toThrow(erster);
	}

	const { giang } = eingemahlen();
	const neue = giang.versuch(17);
	giang.trinken(neue);
	giang.trinken();
	expect(giang.stand().alsNaechstes).toEqual({ rezeptversionId: neue, grund: 'nochmal' });
	giang.waehlen(neue);
	expect(giang.stand().alsNaechstes).toBeNull();
});

test('der erste gültige Shot eines Rezepts macht seine Rezeptversion zur besten, ohne Duell', () => {
	for (const mahltEin of [true, false]) {
		const giang = mitDuellen('G', offeneBohne().bohneId);
		giang.stellen(20);
		if (mahltEin) giang.passtSo();
		const [duenne, dichte] = [giang.versuch(17), giang.versuch(19)];
		giang.waehlen(dichte);

		const am = spaeter();
		const erster = giang.trinken(duenne, { ertrag: null, zeitpunkt: am, jetzt: am });
		expect(giang.stand()).toMatchObject({
			beste: { id: duenne, zurBesten: { grund: 'start', gewechseltAm: am } },
			vergleichsShot: { id: erster }
		});
		expect(duell(erster, spaeter())).toBeNull();

		shotAendern({ id: erster, keinShot: true });
		const naechster = giang.trinken(dichte, { ertrag: null });
		expect(giang.besteId()).toBe(dichte);
		expect(duell(naechster, spaeter())).toBeNull();

		giang.trinken(duenne);
		expect(giang.besteId()).toBe(dichte);
	}
});

test('eine Antwort gilt bis zum nächsten Shot desselben Rezepts, höchstens 48 Stunden', () => {
	const nachDem = (zeitpunkt: Date, millisekunden: number) =>
		new Date(zeitpunkt.getTime() + millisekunden);
	const { bohneId, giang, helena, alte } = eingemahlen();
	const espresso = mitDuellen('G', bohneId, { getraenk: 'espresso' });
	const neue = giang.versuch(17);

	for (const erste of [null, 'schlechter'] as const) {
		const zeitpunkt = spaeter();
		const shotId = giang.trinken(neue, { zeitpunkt });
		if (erste) urteil(shotId, erste);
		const vorher = duell(shotId, zeitpunkt);
		const zuSpaet = nachDem(zeitpunkt, 48 * STUNDE + 1);
		const zu = { ...vorher, zustand: erste ? 'entschieden' : 'verfallen' };
		for (const antwort of ['besser', 'schlechter'] as const) {
			expect(urteil(shotId, antwort, zuSpaet)).toEqual({ ergebnis: 'geschlossen', duell: zu });
		}

		helena.trinken();
		espresso.trinken();
		expect(duell(shotId, zeitpunkt)).toEqual(vorher);
		for (const naechsteVersion of [alte, neue]) {
			const naechster = giang.trinken(naechsteVersion, { zeitpunkt });
			expect(urteil(shotId, 'besser')).toEqual({ ergebnis: 'geschlossen', duell: zu });
			verunglueckt(naechster);
			expect(urteil(shotId, 'besser').ergebnis).toBe('geschlossen');
			shotAendern({ id: naechster, keinShot: true });
			expect(duell(shotId, zeitpunkt)).toEqual(vorher);
		}
		shotAendern({ id: shotId, keinShot: true });
		expect(urteil(shotId, 'besser')).toEqual({ ergebnis: 'geschlossen', duell: zu });
		shotAendern({ id: shotId, keinShot: false });
		expect(giang.besteId()).toBe(alte);

		const genau = nachDem(zeitpunkt, 48 * STUNDE);
		expect(urteil(shotId, 'gleich', genau)).toMatchObject({
			ergebnis: 'gespeichert',
			duell: { urteil: 'gleich', beantwortetAm: genau, zustand: 'aenderbar' }
		});
	}
});

test('eine geänderte Antwort ersetzt die alte samt ihrem Wechsel der besten', () => {
	for (const danach of ['schlechter', 'weiss-nicht-mehr'] as const) {
		const { giang, alte } = eingemahlen();
		const neue = giang.versuch(17);
		const shotId = giang.trinken(neue);
		urteil(shotId, 'besser');
		urteil(shotId, danach);
		expect(giang.besteId(), danach).toBe(alte);
		urteil(shotId, 'besser');
		expect(giang.besteId(), danach).toBe(neue);

		const dritte = giang.versuch(19);
		giang.waehlen(dritte);
		const vorher = duell(shotId, spaeter());
		expect(urteil(shotId, 'besser')).toEqual({ ergebnis: 'unveraendert', duell: vorher });
		expect(giang.besteId(), 'von Hand gewählt').toBe(dritte);
		urteil(shotId, danach);
		expect(giang.besteId(), 'von Hand gewählt').toBe(dritte);
		urteil(shotId, 'besser');
		expect(giang.besteId(), 'jüngste Aussage').toBe(neue);
	}
});

test('vor dem Einmahlen gibt es kein Duell, auch nicht mit dem Shot, der einmahlt', () => {
	const { giang } = nichtEingemahlen();
	const alte = giang.besteId();
	giang.trinken(alte, { laufzeit: null });
	const davor = giang.trinken(giang.versuch(17), { laufzeit: null });
	expect(duell(davor, spaeter())).toBeNull();
	expect(giang.stand().alsNaechstes).toEqual({
		rezeptversionId: alte,
		grund: 'nicht-eingemahlen'
	});

	const einmahlender = giang.trinken(giang.versuch(19), { laufzeit: 15 });
	expect(giang.packung().eingemahlen).toBe(true);
	expect(duell(einmahlender, spaeter())).toBeNull();
	expect(giang.besteId()).toBe(alte);
	expect(giang.stand().alsNaechstes).toBeNull();
});

test('nach einer neuen Packung zählt ein Duell erst, wenn die beste damit richtig lief', () => {
	const { bohneId, packungId, giang, helena, alte } = eingemahlen();
	helena.trinken();
	packungLeer({ packungId, jetzt: spaeter() });
	const naechste = packungSpeichern({ bohneId, jetzt: spaeter() });
	packungOeffnen({ packungId: naechste, jetzt: spaeter() });
	helena.trinken();
	expect(giang.packung()).toMatchObject({ id: naechste, eingemahlen: true });
	const zuerstDieBeste = { rezeptversionId: alte, grund: 'neue-packung' };
	expect(giang.stand().alsNaechstes).toEqual(zuerstDieBeste);

	const zuFrueh = giang.trinken(giang.versuch(17));
	expect(urteil(zuFrueh, 'besser').duell).toMatchObject({
		zaehlt: false,
		zaehltGrund: 'neue-packung',
		folge: 'nochmal'
	});
	expect(giang.besteId()).toBe(alte);
	expect(giang.stand().alsNaechstes).toEqual(zuerstDieBeste);
	giang.trinken();
	expect(duell(giang.trinken(giang.versuch(17)), spaeter())).toMatchObject(ZAEHLT);

	for (const [stufen, erwartet] of [
		[[21], { zaehlt: false, zaehltGrund: 'neue-packung' }],
		[[21, 20], ZAEHLT]
	] as const) {
		const frueher = nichtEingemahlen().giang;
		frueher.trinken(frueher.besteId(), { laufzeit: null });
		for (const mahlgrad of stufen) expect(frueher.stellen(mahlgrad)).toBe('eingetragen');
		frueher.passtSo();
		const neuer = frueher.trinken(frueher.versuch(17));
		expect(duell(neuer, spaeter()), stufen.join()).toMatchObject(erwartet);
	}
});

test('nach dem Mitrücken zählt ein Duell erst, wenn ein Shot von irgendwem gepasst hat', () => {
	const { giang, helena } = eingemahlen();
	helena.trinken();
	for (const laufzeit of [20, 20]) giang.trinken(giang.besteId(), { laufzeit });
	expect(giang.annehmen()).toBe('beantwortet');
	const neue = giang.versuch(17);
	const antreten = () => duell(giang.trinken(neue, { laufzeit: null }), spaeter());

	const zaehltNicht = { zaehlt: false, zaehltGrund: 'mitgerueckt' };
	expect(antreten()).toMatchObject(zaehltNicht);
	helena.trinken(helena.besteId(), { laufzeit: 20 });
	expect(antreten()).toMatchObject(zaehltNicht);
	expect(giang.stand().alsNaechstes).toMatchObject({ grund: 'mitgerueckt' });
	helena.trinken();
	expect(antreten()).toMatchObject(ZAEHLT);

	const eigener = eingemahlen().giang;
	const ergebnis = eigener.eintragen(22);
	if (ergebnis.ergebnis !== 'nur-dieses-rezept') throw new Error(`Es kam ${ergebnis.ergebnis}`);
	const mitEigenem = eigener.trinken(ergebnis.rezeptversionId, { mahlgrad: 22 });
	expect(duell(mitEigenem, spaeter())).toMatchObject(ZAEHLT);
});

test('nach 7 Tagen wird zuerst die beste vorgeschlagen, ein Duell zählt trotzdem', () => {
	const { giang, alte, erster } = eingemahlen();
	const getrunkenAm = shot(erster)?.zeitpunkt.getTime() ?? 0;
	const tage7 = new Date(getrunkenAm + 7 * 24 * STUNDE);
	const danach = new Date(tage7.getTime() + 1);
	expect(giang.stand(tage7).alsNaechstes).toBeNull();
	expect(giang.stand(danach).alsNaechstes).toEqual({
		rezeptversionId: alte,
		grund: 'vergleich-alt'
	});

	const neue = giang.versuch(17);
	const rechtzeitig = giang.trinken(neue, { zeitpunkt: tage7, jetzt: danach });
	expect(duell(rechtzeitig, danach)).toMatchObject(ZAEHLT);
	const spaeterer = giang.trinken(neue, { zeitpunkt: danach, jetzt: danach });
	expect(urteil(spaeterer, 'besser', danach).duell).toMatchObject({
		zaehlt: true,
		zaehltGrund: 'vergleich-alt',
		folge: 'neue-beste'
	});
	expect(giang.besteId()).toBe(neue);
});

test('„duell“, „duelle“ und „ueberblick“ liefern alle Angaben und den Zustand', () => {
	const { bohneId, giang, helena, erster } = eingemahlen();
	const espresso = mitDuellen('G', bohneId, { getraenk: 'espresso' });
	for (const { trinken } of [helena, espresso]) trinken();
	const seine = { kuerzel: 'G', bohneId, getraenk: 'latte' } as const;
	expect(duelle(seine, spaeter())).toEqual([]);
	expect(duelle({ ...seine, getraenk: 'cappuccino' }, spaeter())).toEqual([]);

	const neue = giang.versuch(17);
	const antreten = () => giang.trinken(neue);
	const verfallenes = antreten();
	const entschiedenes = antreten();
	urteilen({ shotId: entschiedenes, urteil: 'gleich', quelle: 'claude', jetzt: spaeter() });
	const zeitpunkt = spaeter();
	const offenes = giang.trinken(neue, { zeitpunkt });
	const vonEspresso = espresso.trinken(espresso.versuch(17));
	const vonHelena = helena.trinken(helena.versuch(17));

	const offen = {
		...seine,
		shotId: offenes,
		rezeptversionId: neue,
		zeitpunkt,
		vergleichsShotId: erster,
		...ZAEHLT,
		urteil: null,
		beantwortetAm: null,
		folge: null,
		quelle: 'app',
		zustand: 'offen'
	};
	const wartend = () =>
		ueberblick(spaeter()).map((person) => person.duelle.map(({ shotId }) => shotId));
	expect(duell(offenes, spaeter())).toEqual(offen);
	expect(duelle(seine, spaeter())).toMatchObject([
		offen,
		{ shotId: entschiedenes, urteil: 'gleich', quelle: 'claude', zustand: 'entschieden' },
		{ shotId: verfallenes, urteil: null, quelle: 'app', zustand: 'verfallen' }
	]);
	expect(wartend()).toEqual([[offenes, vonEspresso], [vonHelena]]);
	expect(ueberblick(spaeter())[0]?.duelle[0]).toEqual(offen);

	const beantwortetAm = spaeter();
	const beantwortet = {
		...offen,
		urteil: 'schlechter',
		beantwortetAm,
		folge: 'beste-bleibt',
		zustand: 'aenderbar'
	};
	expect(urteil(offenes, 'schlechter', beantwortetAm).duell).toEqual(beantwortet);
	expect(duelle(seine, spaeter())[0]).toEqual(beantwortet);
	expect(wartend()).toEqual([[vonEspresso], [vonHelena]]);
	expect(duell('unbekannt', spaeter())).toBeNull();
});
