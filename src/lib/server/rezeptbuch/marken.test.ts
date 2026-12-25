import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	neuesZielUebernehmen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezeptversion,
	rezeptversionen,
	shot,
	shotAendern,
	type Shotaenderung
} from './index';
import {
	eingemahlen,
	mitDuellen,
	mitTipps,
	nichtEingemahlen,
	offeneBohne,
	rezeptAn,
	spaeter,
	urteil
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const MARKEN = ['verunglueckt', 'keinShot'] as const;
type Marke = (typeof MARKEN)[number];

const vonAuf = <Vorher, Nachher>(vorher: Vorher, nachher: Nachher) => ({ vorher, nachher });

const NICHTS: Shotaenderung = {
	beste: null,
	alsNaechstes: null,
	vergleichsShotId: null,
	ueblicheLaufzeit: null,
	eingemahlen: null,
	vorschlagOffen: null,
	duellEntschieden: null
};
const ENTSCHIEDEN = vonAuf(true, false);

const markieren = (id: string, marke: Marke, gesetzt = true) =>
	shotAendern({ id, [marke]: gesetzt, jetzt: spaeter() });

function umgekehrt(aenderung: Shotaenderung): Record<string, unknown> {
	return Object.fromEntries(
		Object.entries(aenderung).map(([feld, eine]) => [
			feld,
			eine && vonAuf(eine.nachher, eine.vorher)
		])
	);
}

function hinUndZurueck(
	{ stand }: Pick<ReturnType<typeof rezeptAn>, 'stand'>,
	id: string,
	marke: Marke,
	erwartet: Partial<Shotaenderung>,
	dazwischen: () => void = () => {}
) {
	const { kuerzel, bohneId, getraenk } = stand().beste;
	const mahlgrade = () => ({
		grundwert: stand().packung?.letzteAenderung,
		versionen: rezeptversionen({ kuerzel, bohneId, getraenk }).map((eine) => eine.mahlgrad)
	});
	const vorher = { stand: stand(), mahlgrade: mahlgrade() };
	const markiert = markieren(id, marke);
	expect(markiert, marke).toEqual({ ...NICHTS, ...erwartet });
	expect(mahlgrade(), marke).toEqual(vorher.mahlgrade);
	dazwischen();
	expect(markieren(id, marke, false), marke).toEqual(umgekehrt(markiert));
	expect({ stand: stand(), mahlgrade: mahlgrade() }, marke).toEqual(vorher);
}

const mitNummer = (id: number) => ({
	rezeptversionId: id,
	nummer: rezeptversion(id)?.nummer ?? 0
});
const nochmal = (id: number) => ({ ...mitNummer(id), grund: 'nochmal' as const });

function nachEinemDuell(marke: Marke): void {
	const { giang, alte, erster } = eingemahlen();
	const [neue, andere] = [giang.versuch(17), giang.versuch(19)];
	const sieger = giang.trinken(neue);
	urteil(sieger, 'besser');
	const siegGenommen = {
		beste: vonAuf(mitNummer(neue), mitNummer(alte)),
		alsNaechstes: vonAuf(null, nochmal(neue)),
		vergleichsShotId: vonAuf(sieger, erster),
		ueblicheLaufzeit: vonAuf({ laufzeit: 30, ertrag: 30.6 }, null),
		duellEntschieden: ENTSCHIEDEN
	};
	hinUndZurueck(giang, sieger, marke, siegGenommen);

	const verlierer = giang.trinken(andere);
	urteil(verlierer, 'schlechter');
	hinUndZurueck(giang, sieger, marke, siegGenommen);
	hinUndZurueck(giang, verlierer, marke, {
		alsNaechstes: vonAuf(null, nochmal(andere)),
		ueblicheLaufzeit: vonAuf({ laufzeit: 30, ertrag: 34.2 }, null),
		duellEntschieden: ENTSCHIEDEN
	});

	const zweiter = giang.trinken(neue);
	hinUndZurueck(giang, zweiter, marke, {
		vergleichsShotId: vonAuf(zweiter, sieger),
		...(marke === 'verunglueckt' && { alsNaechstes: vonAuf(null, nochmal(neue)) })
	});
	urteil(giang.trinken(andere), 'besser');
	hinUndZurueck(giang, sieger, marke, {
		ueblicheLaufzeit: vonAuf({ laufzeit: 30, ertrag: 30.6 }, null),
		duellEntschieden: ENTSCHIEDEN
	});
	hinUndZurueck(giang, zweiter, marke, {});

	const imTipp = mitTipps();
	imTipp.regeln(-1, 0);
	const richtung = imTipp.tipp();
	const { shotId, rezeptversionId } = imTipp.duellieren('schlechter');
	const verbraucht = imTipp.tipp();
	markieren(shotId, marke);
	expect(imTipp.stand()).toMatchObject({ alsNaechstes: { rezeptversionId }, tipp: null });
	urteil(imTipp.trinken(imTipp.versuch(17)), 'gleich');
	expect(imTipp.tipp(), 'Richtung nicht verbraucht').toEqual(richtung);
	markieren(shotId, marke, false);
	expect(imTipp.tipp()).toEqual(verbraucht);

	const { giang: wechselnder, alte: erste } = eingemahlen();
	const siege = [wechselnder.versuch(17), erste].map((id) => {
		const gewonnener = wechselnder.trinken(id);
		urteil(gewonnener, 'besser');
		return gewonnener;
	});
	for (const id of siege) markieren(id, marke);
	wechselnder.trinken();
	expect(wechselnder.stand()).toMatchObject({ beste: { id: erste }, alsNaechstes: null });

	const mitClaude = mitTipps();
	mitClaude.regeln(-1, 0);
	mitClaude.vonClaude({ temperatur: 90 });
	const claudesTipp = mitClaude.tipp();
	const ueberholender = mitClaude.trinken(mitClaude.versuch(17));
	urteil(ueberholender, 'besser');
	expect(mitClaude.tipp()).not.toMatchObject({ von: 'claude' });
	markieren(ueberholender, marke);
	expect(mitClaude.tipp()).toEqual(claudesTipp);

	const mitZiel = mitTipps();
	const getrunkene = mitZiel.versuch(17);
	const verfehlter = mitZiel.trinken(getrunkene, { ertrag: 24 });
	urteil(verfehlter, 'besser');
	neuesZielUebernehmen({ shotId: verfehlter, jetzt: spaeter() });
	const ziel = mitZiel.stand().beste.id;
	hinUndZurueck(mitZiel, verfehlter, marke, {
		beste: vonAuf(mitNummer(ziel), mitNummer(mitZiel.alte)),
		alsNaechstes: vonAuf({ ...mitNummer(ziel), grund: 'kein-vergleich' }, nochmal(getrunkene)),
		vergleichsShotId: vonAuf(null, mitZiel.erster),
		ueblicheLaufzeit: vonAuf({ laufzeit: 30, ertrag: 24 }, null),
		duellEntschieden: ENTSCHIEDEN
	});
}

function nachDemEinmahlen(marke: Marke): void {
	const passendes = () => {
		const { giang } = nichtEingemahlen();
		return { giang, erster: giang.shot(12).id };
	};
	const nachgekauft = ({ stand, packung, mahlgrad }: ReturnType<typeof rezeptAn>) => {
		const { bohneId } = stand().beste;
		packungLeer({ packungId: packung().id, jetzt: spaeter() });
		packungOeffnen({
			packungId: packungSpeichern({ bohneId, jetzt: spaeter() }),
			jetzt: spaeter()
		});
		return mahlgrad();
	};
	const ohneAnderen = passendes();
	const zuerstDieBeste = mitNummer(ohneAnderen.giang.besteId());
	hinUndZurueck(ohneAnderen.giang, ohneAnderen.erster, marke, {
		alsNaechstes: vonAuf(null, { ...zuerstDieBeste, grund: 'nicht-eingemahlen' }),
		vergleichsShotId: vonAuf(ohneAnderen.erster, null),
		ueblicheLaufzeit: vonAuf({ laufzeit: 12, ertrag: 36 }, null),
		eingemahlen: vonAuf(true, false)
	});
	markieren(ohneAnderen.erster, marke);
	ohneAnderen.giang.stellen(19);
	const neuer = ohneAnderen.giang.shot(15).id;
	expect(ohneAnderen.giang.stand()).toMatchObject({
		beste: { ueblicheLaufzeit: { laufzeit: 15 } },
		packung: { eingemahlen: true }
	});
	markieren(ohneAnderen.erster, marke, false);
	hinUndZurueck(ohneAnderen.giang, neuer, marke, {
		alsNaechstes: vonAuf(null, { ...zuerstDieBeste, grund: 'mitgerueckt' }),
		vergleichsShotId: vonAuf(neuer, ohneAnderen.erster),
		ueblicheLaufzeit: vonAuf({ laufzeit: 15, ertrag: 36 }, { laufzeit: 12, ertrag: 36 })
	});
	expect(markieren(ohneAnderen.erster, marke)).toEqual(NICHTS);
	expect(markieren(neuer, marke).eingemahlen).toEqual(vonAuf(true, false));
	for (const id of [neuer, ohneAnderen.erster]) markieren(id, marke, false);
	expect(nachgekauft(ohneAnderen.giang), 'neu eingemahlen').toBe(19);

	for (const [laufzeit, uebernimmt] of [
		[10, true],
		[25, false]
	] as const) {
		const { giang, erster } = passendes();
		const verstellter = giang.shot(12, { mahlgrad: 25 }).id;
		const zweiter = giang.shot(laufzeit).id;
		const beste = mitNummer(giang.besteId());
		hinUndZurueck(giang, erster, marke, {
			ueblicheLaufzeit: vonAuf({ laufzeit: 12, ertrag: 36 }, null),
			...(uebernimmt
				? {}
				: {
						alsNaechstes: vonAuf(
							{ ...beste, grund: 'nochmal' },
							{ ...beste, grund: 'nicht-eingemahlen' }
						),
						vergleichsShotId: vonAuf(verstellter, zweiter),
						eingemahlen: vonAuf(true, false)
					})
		});
		markieren(erster, marke);
		const { bohneId } = giang.stand().beste;
		const vorlage = () => rezeptAn('G', offeneBohne().bohneId).packung().ersterMahlgrad?.bohneId;
		expect(vorlage() === bohneId).toBe(uebernimmt);
		giang.stellen(18);
		expect(nachgekauft(giang)).toBe(uebernimmt ? 20 : 18);
	}

	const bestaetigt = nichtEingemahlen().giang;
	const zuLangsamer = bestaetigt.shot(25).id;
	bestaetigt.passtSo();
	expect(markieren(zuLangsamer, marke).eingemahlen).toEqual(vonAuf(true, false));
	expect(bestaetigt.passtSo()).toBe('beantwortet');
	expect(markieren(zuLangsamer, marke, false).eingemahlen).toBeNull();
	expect(markieren(zuLangsamer, marke).eingemahlen, 'ohne Shot bestätigt').toBeNull();

	const { giang: mitZweien, erster: zuerst } = passendes();
	for (const _ of ['einmal', 'zweimal']) mitZweien.shot(25);
	expect(mitZweien.passtSo()).toBe('beantwortet');
	expect(markieren(zuerst, marke).eingemahlen, 'mit „Passt so“ übernommen').toBeNull();
	expect(mitZweien.packung().eingemahlen).toBe(true);

	const { giang, erster } = eingemahlen();
	giang.shot(20);
	const zweiter = giang.shot(20).id;
	giang.passtSo();
	const { ueblicheLaufzeit } = giang.stand().beste;
	expect(ueblicheLaufzeit?.laufzeit).toBe(20);
	hinUndZurueck(giang, zweiter, marke, {
		alsNaechstes: vonAuf(null, nochmal(giang.besteId())),
		vergleichsShotId: vonAuf(zweiter, erster),
		ueblicheLaufzeit: vonAuf({ laufzeit: 20, ertrag: 36 }, { laufzeit: 30, ertrag: 32.4 })
	});
}

test.for(MARKEN)(
	'„%s“ nimmt zurück, was aus dem Shot kommt und noch gilt, und stellt es wieder her',
	(marke) => {
		nachEinemDuell(marke);
		nachDemEinmahlen(marke);
	}
);

test.for(MARKEN)('ein offener Vorschlag verschwindet mit seinem Shot, „%s“', (marke) => {
	const mitVorschlag = () => {
		const { giang, helena } = eingemahlen();
		helena.trinken();
		const erster = giang.shot(23, { ertrag: 32.4 }).id;
		const zweiter = giang.shot(23, { ertrag: 32.4 }).id;
		expect(giang.striche()).toBe(-1);
		return { giang, helena, erster, zweiter };
	};
	const { giang, erster, zweiter } = mitVorschlag();
	const vorschlag = giang.packung().vorschlag;
	const weg = {
		vergleichsShotId: vonAuf(zweiter, erster),
		vorschlagOffen: vonAuf(true, false)
	};
	const nurVerunglueckt = marke === 'verunglueckt' && {
		alsNaechstes: vonAuf(null, nochmal(giang.besteId()))
	};
	hinUndZurueck(giang, zweiter, marke, { ...weg, ...nurVerunglueckt }, () => {
		expect(giang.packung().vorschlag).toBeNull();
		expect(giang.annehmen({ vorschlagId: vorschlag?.id ?? 0 })).toBe('ueberholt');
	});
	hinUndZurueck(giang, erster, marke, {});
	expect(giang.packung().vorschlag).toEqual(vorschlag);

	for (const dazwischen of [
		({ giang: person }: ReturnType<typeof mitVorschlag>) => person.zurueck(),
		({ helena: person }: ReturnType<typeof mitVorschlag>) => person.trinken()
	]) {
		const lage = mitVorschlag();
		lage.giang.annehmen();
		lage.giang.shot(23, { ertrag: 32.4 });
		const juengster = lage.giang.shot(22, { ertrag: 32.4 }).id;
		expect(lage.giang.striche()).toBe(-1);
		markieren(juengster, marke);
		expect(lage.giang.packung().vorschlag).toBeNull();
		dazwischen(lage);
		const nachher = lage.giang.packung();
		expect(markieren(juengster, marke, false).vorschlagOffen).toBeNull();
		expect(lage.giang.packung()).toEqual(nachher);
	}
});

test.for(MARKEN)('ein neues Duell macht den Verlust eines Siegs endgültig, „%s“', (marke) => {
	const mitSieg = () => {
		const lage = eingemahlen();
		const { giang } = lage;
		const espresso = mitDuellen('G', lage.bohneId, { getraenk: 'espresso' });
		espresso.trinken();
		const neue = giang.versuch(17);
		const sieger = giang.trinken(neue);
		urteil(sieger, 'besser');
		return { ...lage, espresso, neue, sieger, dritte: giang.versuch(19) };
	};
	type Lage = ReturnType<typeof mitSieg>;
	const alte = ({ alte: id }: Lage) => id;
	const neue = ({ neue: id }: Lage) => id;
	const dritte = ({ dritte: id }: Lage) => id;
	const duellieren =
		(...antworten: Parameters<typeof urteil>[1][]) =>
		(lage: Lage) => {
			const shotId = lage.giang.trinken(lage.dritte);
			for (const antwort of antworten) urteil(shotId, antwort);
		};
	const faelle: [string, (lage: Lage) => void, (lage: Lage) => number][] = [
		['verloren', duellieren('schlechter'), alte],
		['gewonnen', duellieren('besser'), dritte],
		['danach geändert', duellieren('schlechter', 'weiss-nicht-mehr'), alte],
		['weiß nicht mehr', duellieren('weiss-nicht-mehr'), neue],
		[
			'neues Ziel, danach geändert',
			({ giang, dritte: id }) => {
				const shotId = giang.trinken(id, { ertrag: 24 });
				urteil(shotId, 'besser');
				neuesZielUebernehmen({ shotId, jetzt: spaeter() });
				urteil(shotId, 'schlechter');
			},
			alte
		],
		[
			'anderes Rezept',
			({ espresso }) => urteil(espresso.trinken(espresso.versuch(17)), 'besser'),
			neue
		],
		['von Hand', ({ giang, dritte: id }) => giang.waehlen(id), dritte]
	];
	for (const [fall, dazwischen, erwartet] of faelle) {
		const lage = mitSieg();
		markieren(lage.sieger, marke);
		dazwischen(lage);
		markieren(lage.sieger, marke, false);
		expect(lage.giang.besteId(), fall).toBe(erwartet(lage));
	}

	const berichtigt = mitSieg();
	const spaeteres = berichtigt.giang.trinken(berichtigt.dritte);
	urteil(spaeteres, 'schlechter');
	markieren(berichtigt.sieger, marke);
	expect(urteil(spaeteres, 'gleich').ergebnis).toBe('gespeichert');
	markieren(berichtigt.sieger, marke, false);
	expect(berichtigt.giang.besteId(), 'nur berichtigt').toBe(berichtigt.neue);

	const { giang, alte: bisherige } = eingemahlen();
	const [davor, verfehlter] = [giang.trinken(giang.versuch(19)), 'verfehlter'];
	giang.trinken(giang.versuch(17), { id: verfehlter, ertrag: 24 });
	urteil(verfehlter, 'besser');
	const uebernehmen = () => neuesZielUebernehmen({ shotId: verfehlter, jetzt: spaeter() });
	const ziel = uebernehmen();
	markieren(verfehlter, 'keinShot');
	urteil(davor, 'schlechter');
	markieren(verfehlter, 'keinShot', false);
	expect(uebernehmen()).toEqual({ ...ziel, ergebnis: 'unveraendert' });
	expect(giang.besteId()).toBe(bisherige);
});

test('was nichts bewirkt, meldet nichts, und zwei Marken müssen beide weg', () => {
	const { giang } = eingemahlen();
	const [mittlerer, zweiter] = [giang.trinken(), giang.trinken()];
	for (const marke of MARKEN) {
		expect(markieren(mittlerer, marke)).toEqual(NICHTS);
		expect(markieren(mittlerer, marke)).toEqual(NICHTS);
		expect(markieren(mittlerer, marke, false)).toEqual(NICHTS);
	}
	const vorher = giang.stand();
	expect(shotAendern({ id: zweiter, keinShot: true, verunglueckt: true })).not.toEqual(NICHTS);
	expect(giang.stand().vergleichsShot?.id).toBe(mittlerer);
	markieren(zweiter, 'keinShot', false);
	expect(shot(zweiter)).toMatchObject({ keinShot: false, verunglueckt: true });
	expect(giang.stand().vergleichsShot?.id).toBe(mittlerer);
	markieren(zweiter, 'verunglueckt', false);
	expect(giang.stand()).toEqual(vorher);
	for (const marke of MARKEN) expect(() => markieren('unbekannt', marke)).toThrow('unbekannt');
});
