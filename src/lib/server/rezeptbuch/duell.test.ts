import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { STUNDE } from '#lib/dauer.ts';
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
	ueberblick,
	urteilen
} from './index';
import {
	bestellt,
	eingemahlen,
	mitDuellen,
	nichtEingemahlen,
	offeneBohne,
	spaeter,
	urteil,
	verunglueckt
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const GUELTIGER = { verunglueckt: false, keinShot: false, nurVerlauf: false };
const KURVE: [number, number][] = [
	[0, 0],
	[31400, 362]
];
const ZAEHLT = { zaehlt: true, zaehltGrund: 'vergleich-passt' };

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
		expect(giang.besteId()).toBe(duenne);
		const naechster = giang.trinken(dichte, { ertrag: null });
		expect(giang.besteId()).toBe(dichte);
		expect(duell(naechster, spaeter())).toBeNull();

		giang.trinken(duenne);
		expect(giang.besteId()).toBe(mahltEin ? dichte : duenne);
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
	giang.trinken(giang.besteId(), { laufzeit: null });
	const duenne = giang.versuch(17);
	const davor = giang.trinken(duenne, { laufzeit: null });
	expect(duell(davor, spaeter())).toBeNull();
	expect(giang.stand().alsNaechstes).toEqual({
		rezeptversionId: duenne,
		grund: 'nicht-eingemahlen'
	});

	const dichte = giang.versuch(19);
	const einmahlender = giang.trinken(dichte, { laufzeit: 15 });
	expect(giang.packung().eingemahlen).toBe(true);
	expect(duell(einmahlender, spaeter())).toBeNull();
	expect(giang.besteId()).toBe(dichte);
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
	for (const laufzeit of [22, 22]) giang.trinken(giang.besteId(), { laufzeit });
	expect(giang.annehmen()).toBe('beantwortet');
	const neue = giang.versuch(17);
	const antreten = () => duell(giang.trinken(neue, { laufzeit: null }), spaeter());

	const zaehltNicht = { zaehlt: false, zaehltGrund: 'mitgerueckt' };
	expect(antreten()).toMatchObject(zaehltNicht);
	helena.trinken(helena.besteId(), { laufzeit: 22 });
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
	const seine = { kuerzel: 'G', bohneId, getraenk: 'milchgetraenk' } as const;
	expect(duelle(seine, spaeter())).toEqual([]);
	expect(duelle({ ...seine, getraenk: 'espresso' }, spaeter())).toEqual([]);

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
		gezogenAls: 'milchgetraenk',
		shotId: offenes,
		rezeptversionId: neue,
		zeitpunkt,
		vergleichsShotId: erster,
		...ZAEHLT,
		zaehltDoch: false,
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

test('ein nachgetragener Shot lässt eine beste stehen, die danach jemand gewählt hat', () => {
	const { bohneId, giang } = nichtEingemahlen();
	const [duenne, dichte] = [giang.versuch(17), giang.versuch(19)];
	const bestellung = bestellt('G', bohneId, 'milchgetraenk', { rezeptversionId: duenne });
	giang.waehlen(dichte);

	const nachgetragener = giang.trinken(duenne, {
		bestellungId: bestellung.id,
		zeitpunkt: bestellung.angetipptAm,
		laufzeit: null,
		quelle: 'app'
	});
	expect(giang.stand()).toMatchObject({ beste: { id: dichte }, vergleichsShot: null });
	expect(shot(nachgetragener)).toMatchObject(GUELTIGER);
	expect(duell(nachgetragener, spaeter())).toBeNull();

	const naechster = giang.trinken(dichte);
	expect(giang.stand()).toMatchObject({ beste: { id: dichte }, vergleichsShot: { id: naechster } });
});

test('ohne Entscheidung seitdem macht auch ein später erster Shot seine zur besten', () => {
	const vorbereitet = () => {
		const { bohneId, giang } = nichtEingemahlen();
		const helena = mitDuellen('H', bohneId);
		const [duenne, dichte] = [giang.versuch(17), giang.versuch(19)];
		return { giang, helena, duenne, dichte };
	};
	type Lage = ReturnType<typeof vorbereitet>;
	const nichts = () => {};
	const faelle: [string, (lage: Lage) => void, (lage: Lage, zeitpunkt: Date) => void][] = [
		['niemand', nichts, nichts],
		['davor', ({ giang, dichte }) => giang.waehlen(dichte), nichts],
		[
			'genau dann',
			nichts,
			({ dichte }, zeitpunkt) => besteWaehlen({ rezeptversionId: dichte, jetzt: zeitpunkt })
		],
		['andere Person', nichts, ({ helena }) => helena.waehlen(helena.versuch(17))],
		['Marke', nichts, ({ giang, dichte }) => verunglueckt(giang.trinken(dichte))]
	];
	for (const [fall, davor, danach] of faelle) {
		const lage = vorbereitet();
		davor(lage);
		const zeitpunkt = spaeter();
		danach(lage, zeitpunkt);
		const erster = lage.giang.trinken(lage.duenne, { zeitpunkt });
		expect(lage.giang.stand(), fall).toMatchObject({
			beste: { id: lage.duenne, zurBesten: { grund: 'start' } },
			vergleichsShot: { id: erster }
		});
		expect(duell(erster, spaeter()), fall).toBeNull();
	}
});

function mitSpaeterEntscheidung(
	entscheiden: (lage: {
		giang: ReturnType<typeof mitDuellen>;
		dritte: number;
		gegner: string;
	}) => void
) {
	const { giang, alte, erster } = eingemahlen();
	const [neue, dritte] = [giang.versuch(17), giang.versuch(19)];
	const gegner = giang.trinken(dritte);
	const zeitpunkt = spaeter();
	entscheiden({ giang, dritte, gegner });
	expect(giang.besteId()).toBe(dritte);
	const nachreichen = () =>
		giang.trinken(neue, { zeitpunkt, werteVon: 'waage', kurve: KURVE, quelle: 'app' });
	return { giang, alte, erster, dritte, gegner, nachreichen };
}

test('ein nachgereichter Shot tritt nicht gegen eine beste an, die erst nach ihm kam', () => {
	const entscheidungen: Parameters<typeof mitSpaeterEntscheidung>[0][] = [
		({ giang, dritte }) => giang.waehlen(dritte),
		({ gegner }) => urteil(gegner, 'besser')
	];
	for (const entscheiden of entscheidungen) {
		const { giang, dritte, nachreichen } = mitSpaeterEntscheidung(entscheiden);
		const nachgereichter = nachreichen();
		expect(duell(nachgereichter, spaeter())).toBeNull();
		expect(giang.besteId()).toBe(dritte);
		expect(shot(nachgereichter)).toMatchObject({ ...GUELTIGER, kurve: KURVE });
	}
});

test('von zwei zusammen verspäteten Shots tritt der zweite gegen den ersten an', () => {
	const { giang } = nichtEingemahlen();
	giang.passtSo();
	const [duenne, dichte] = [giang.versuch(17), giang.versuch(19)];
	const [zuerst, danach] = [spaeter(), spaeter()];

	const erster = giang.trinken(duenne, { zeitpunkt: zuerst });
	const zweiter = giang.trinken(dichte, { zeitpunkt: danach });
	expect(giang.besteId()).toBe(duenne);
	expect(duell(zweiter, spaeter())).toMatchObject({ vergleichsShotId: erster, ...ZAEHLT });
});

test('ein Sieg, dessen Shot eine Marke trägt, hält das Duell des nachgereichten nicht auf', () => {
	for (const marke of ['verunglueckt', 'keinShot'] as const) {
		const { giang, alte, erster, gegner, nachreichen } = mitSpaeterEntscheidung(({ gegner: id }) =>
			urteil(id, 'besser')
		);
		shotAendern({ id: gegner, [marke]: true });
		const nachgereichter = nachreichen();
		expect(giang.besteId(), marke).toBe(alte);
		expect(duell(nachgereichter, spaeter()), marke).toMatchObject({
			vergleichsShotId: erster,
			...ZAEHLT
		});
	}
});

test('auch ein Shot, der nichts über die beste entscheidet, mahlt die Packung ein', () => {
	const { giang } = nichtEingemahlen();
	const [duenne, dichte] = [giang.versuch(17), giang.versuch(19)];
	giang.waehlen(duenne);
	const zeitpunkt = spaeter();
	giang.waehlen(dichte);
	expect(giang.packung().eingemahlen).toBe(false);

	giang.trinken(duenne, { zeitpunkt, laufzeit: 15 });
	expect(giang.besteId()).toBe(dichte);
	expect(giang.packung().eingemahlen).toBe(true);
});
