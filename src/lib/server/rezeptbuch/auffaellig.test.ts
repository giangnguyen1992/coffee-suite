import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { STUNDE } from '#lib/dauer.ts';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	duell,
	neuesZielUebernehmen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	shot,
	shotAendern,
	ueberblick,
	verlauf,
	zaehlenLassen
} from './index';
import { mitTipps, nichtEingemahlen, spaeter, urteil, verunglueckt } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type MitTipps = ReturnType<typeof mitTipps>;

type Kostende = Pick<MitTipps, 'regeln' | 'probieren'>;

function heisserVersuch(giang: Kostende, shotId?: string): number {
	giang.regeln(0, -1, shotId);
	const angenommen = giang.probieren();
	if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
	return angenommen.rezeptversionId;
}

test('auffällig ist ein Shot über 30 % neben der üblichen Laufzeit, sonst schweigt die App', () => {
	const auffaellig = (id: string) => {
		const imVerlauf = verlauf().find((eintrag) => eintrag.id === id);
		if (imVerlauf) expect(imVerlauf.auffaellig, id).toBe(shot(id)?.auffaellig);
		return shot(id)?.auffaellig;
	};
	for (const [laufzeit, ertrag, erwartet] of [
		[21, 32.4, null],
		[20.9, 32.4, 'zu-schnell'],
		[39, 32.4, null],
		[39.1, 32.4, 'zu-langsam'],
		[10.5, 16.2, null],
		[10.4, 16.2, 'zu-schnell'],
		[19.5, 16.2, null],
		[19.6, 16.2, 'zu-langsam']
	] as const) {
		for (const version of [(giang: MitTipps) => giang.alte, heisserVersuch]) {
			const giang = mitTipps();
			const id = giang.trinken(version(giang), { laufzeit, ertrag });
			expect(auffaellig(id), `${laufzeit} s auf ${ertrag} g`).toBe(erwartet);
		}
	}

	const giang = mitTipps();
	const schnell = (anders: Parameters<MitTipps['trinken']>[1] = {}, version = giang.alte) =>
		giang.trinken(version, { laufzeit: 15, ...anders });
	expect(auffaellig(giang.erster), 'ohne übliche Laufzeit').toBeNull();
	expect(auffaellig(schnell({ laufzeit: null, sekundenDisplay: 9 })), 'ohne Laufzeit').toBeNull();
	expect(auffaellig(schnell({ ertrag: null })), 'ohne Ertrag').toBeNull();
	expect(auffaellig(schnell({}, giang.versuch(17))), 'andere Dosis').toBeNull();
	expect(auffaellig(schnell({ mahlgrad: 19 })), 'anderer Mahlgrad').toBeNull();
	const jetzt = new Date(spaeter().getTime() + 60 * STUNDE);
	expect(auffaellig(schnell({ zeitpunkt: spaeter(), jetzt })), 'nur im Verlauf').toBeNull();
	const markierter = schnell();
	for (const marke of ['verunglueckt', 'keinShot'] as const) {
		shotAendern({ id: markierter, [marke]: true });
		expect(auffaellig(markierter), marke).toBeNull();
		shotAendern({ id: markierter, [marke]: false });
		expect(auffaellig(markierter), marke).toBe('zu-schnell');
	}

	const vorher = schnell();
	giang.annehmen();
	const mitAltemMahlgrad = schnell({ mahlgrad: 20 });
	expect(auffaellig(mitAltemMahlgrad), 'Mahlgrad von vor dem Mitrücken').toBeNull();
	expect(auffaellig(vorher), 'damals eingestellt').toBe('zu-schnell');

	const bestaetigt = mitTipps();
	for (const laufzeit of [20, 20]) bestaetigt.trinken(bestaetigt.alte, { laufzeit });
	const [passender] = verlauf();
	expect(passender?.auffaellig).toBe('zu-schnell');
	expect(bestaetigt.passtSo()).toBe('beantwortet');
	expect(shot(passender?.id ?? '')?.auffaellig, 'mit „Passt so“ bestätigt').toBeNull();
	const imDuell = bestaetigt.trinken(heisserVersuch(bestaetigt, passender?.id), { laufzeit: 20 });
	shotAendern({ id: passender?.id ?? '', verunglueckt: true });
	expect(auffaellig(imDuell), 'galt beim Speichern nicht als auffällig').toBeNull();

	const { giang: beimEinmahlen } = nichtEingemahlen();
	const zuSchnell = beimEinmahlen.trinken(beimEinmahlen.besteId(), { laufzeit: 5 });
	beimEinmahlen.passtSo();
	const danach = beimEinmahlen.trinken(beimEinmahlen.besteId(), { laufzeit: 10 });
	expect(auffaellig(zuSchnell), 'mahlt selbst ein').toBeNull();
	expect(auffaellig(danach)).toBe('zu-langsam');
	shotAendern({ id: zuSchnell, keinShot: true });
	expect(auffaellig(danach), 'nicht mehr eingemahlen').toBeNull();
});

test('ein auffälliger Shot ergibt kein Duell, „Zählt doch“ holt es zurück, solange es offen wäre', () => {
	const offene = () => ueberblick(spaeter())[0]?.duelle.map(({ shotId }) => shotId);
	const giang = mitTipps();
	const neue = heisserVersuch(giang);
	const shotId = giang.trinken(neue, { laufzeit: 20 });
	const auffaelliges = duell(shotId, spaeter());
	expect(auffaelliges).toMatchObject({
		zustand: 'auffaellig',
		zaehlt: false,
		zaehltGrund: 'auffaellig',
		zaehltDoch: false,
		vergleichsShotId: giang.erster
	});
	expect(offene()).toEqual([]);
	expect(urteil(shotId, 'besser')).toEqual({ ergebnis: 'geschlossen', duell: auffaelliges });

	const zurueckgeholt = zaehlenLassen({ shotId, jetzt: spaeter() });
	expect(zurueckgeholt).toEqual({
		ergebnis: 'gespeichert',
		duell: {
			...auffaelliges,
			zustand: 'offen',
			zaehlt: true,
			zaehltGrund: 'vergleich-passt',
			zaehltDoch: true
		}
	});
	expect(zaehlenLassen({ shotId, jetzt: spaeter() })).toEqual({
		...zurueckgeholt,
		ergebnis: 'unveraendert'
	});
	expect(shot(shotId)?.auffaellig).toBe('zu-schnell');
	expect(offene()).toEqual([shotId]);
	urteil(shotId, 'besser');
	expect(giang.besteId()).toBe(neue);

	const befristet = mitTipps();
	const version = heisserVersuch(befristet);
	const zeitpunkt = spaeter();
	const [genau, zuSpaet] = [0, 1].map((ms) => new Date(zeitpunkt.getTime() + 48 * STUNDE + ms));
	const verpasster = befristet.trinken(version, { laufzeit: 20, zeitpunkt });
	expect(zaehlenLassen({ shotId: verpasster, jetzt: zuSpaet ?? zeitpunkt })).toMatchObject({
		ergebnis: 'geschlossen',
		duell: { zustand: 'verfallen', zaehltDoch: false }
	});
	expect(zaehlenLassen({ shotId: verpasster, jetzt: genau ?? zeitpunkt }).ergebnis).toBe(
		'gespeichert'
	);
	expect(zaehlenLassen({ shotId: verpasster, jetzt: zuSpaet ?? zeitpunkt }).ergebnis).toBe(
		'geschlossen'
	);
	const ueberholter = befristet.trinken(version, { laufzeit: 20 });
	const normaler = befristet.trinken(version);
	for (const id of [ueberholter, normaler]) {
		expect(zaehlenLassen({ shotId: id, jetzt: spaeter() }).ergebnis).toBe('geschlossen');
	}
	for (const id of [befristet.erster, 'unbekannt']) {
		expect(() => zaehlenLassen({ shotId: id, jetzt: spaeter() })).toThrow(id);
	}

	const nachWochen = mitTipps();
	const jetzt = new Date(spaeter().getTime() + 8 * 24 * STUNDE);
	const alter = { laufzeit: 20, zeitpunkt: jetzt, jetzt };
	const spaeterShot = nachWochen.trinken(heisserVersuch(nachWochen), alter);
	expect(zaehlenLassen({ shotId: spaeterShot, jetzt }).duell).toMatchObject({
		zaehlt: true,
		zaehltGrund: 'vergleich-alt'
	});
});

test('auffällig geht der verfehlten Menge vor, neue Packung und Mitrücken gehen beidem vor', () => {
	const giang = mitTipps();
	const shotId = giang.trinken(heisserVersuch(giang), { ertrag: 25, laufzeit: 15 });
	expect(duell(shotId, spaeter())?.zaehltGrund).toBe('auffaellig');
	expect(zaehlenLassen({ shotId, jetzt: spaeter() }).duell).toMatchObject({
		zustand: 'offen',
		zaehlt: false,
		zaehltGrund: 'menge-verfehlt'
	});
	urteil(shotId, 'besser');
	expect(neuesZielUebernehmen({ shotId, jetzt: spaeter() }).ergebnis).toBe('gespeichert');
	expect(giang.stand().beste).toMatchObject({ ertrag: 25, temperatur: 94 });

	const mitgerueckt = mitTipps();
	const neue = heisserVersuch(mitgerueckt);
	for (const laufzeit of [22, 22]) mitgerueckt.trinken(mitgerueckt.alte, { laufzeit });
	mitgerueckt.annehmen();
	const { helena, bohneId, packungId, ...nachgekauft } = mitTipps();
	const andere = heisserVersuch(nachgekauft);
	helena.trinken();
	packungLeer({ packungId, jetzt: spaeter() });
	const naechste = packungSpeichern({ bohneId, jetzt: spaeter() });
	packungOeffnen({ packungId: naechste, jetzt: spaeter() });
	helena.trinken();
	for (const [id, grund] of [
		[mitgerueckt.trinken(neue, { laufzeit: 15 }), 'mitgerueckt'],
		[nachgekauft.trinken(andere, { laufzeit: 15 }), 'neue-packung']
	] as const) {
		expect(shot(id)?.auffaellig).toBe('zu-schnell');
		expect(duell(id, spaeter())).toMatchObject({ zustand: 'offen', zaehltGrund: grund });
		expect(zaehlenLassen({ shotId: id, jetzt: spaeter() }).ergebnis).toBe('geschlossen');
	}
});

test('auffällige Shots zählen für den Mahlgrad mit, verunglückte nicht', () => {
	for (const [laufzeit, striche] of [
		[15, -2],
		[45, 2]
	] as const) {
		const giang = mitTipps();
		const neue = heisserVersuch(giang);
		giang.trinken(giang.alte, { laufzeit });
		expect(giang.striche()).toBeNull();
		verunglueckt(giang.trinken(giang.alte, { laufzeit }));
		expect(giang.striche(), 'nach einem verunglückten').toBeNull();
		giang.trinken(neue, { laufzeit });
		expect(giang.striche()).toBe(striche);
	}
});

test('auffällige und verunglückte Shots sind weder Vergleichs-Shot noch Regler der besten', () => {
	const giang = mitTipps();
	giang.regeln(-1, 0);
	const tipp = giang.tipp();
	const auffaelliger = giang.trinken(giang.alte, { laufzeit: 20 });
	giang.regeln(0, 1, auffaelliger);
	const verunglueckter = giang.trinken();
	giang.regeln(0, 1, verunglueckter);
	expect(giang.stand().vergleichsShot?.id).toBe(verunglueckter);
	verunglueckt(verunglueckter);
	expect(giang.stand().vergleichsShot?.id).toBe(giang.erster);
	const guter = giang.trinken();
	expect(giang.stand()).toMatchObject({ vergleichsShot: { id: guter }, tipp });

	const neue = heisserVersuch(giang, guter);
	const auffaelligerSieger = giang.trinken(neue, { laufzeit: 20 });
	zaehlenLassen({ shotId: auffaelligerSieger, jetzt: spaeter() });
	urteil(auffaelligerSieger, 'besser');
	expect(giang.stand()).toMatchObject({
		beste: { id: neue },
		vergleichsShot: { id: auffaelligerSieger }
	});
});

test('nach einem missglückten Shot kommt dieselbe Rezeptversion nochmal dran', () => {
	const missglueckt = {
		auffaellig: (giang: Pick<MitTipps, 'trinken'>, id: number) =>
			giang.trinken(id, { laufzeit: 20 }),
		verunglueckt: (giang: Pick<MitTipps, 'trinken'>, id: number) => {
			const shotId = giang.trinken(id);
			verunglueckt(shotId);
			return shotId;
		}
	};
	for (const [art, trinken] of Object.entries(missglueckt)) {
		const giang = mitTipps();
		const { alte } = giang;
		const neue = heisserVersuch(giang);
		const nochmal = (rezeptversionId: number) => ({
			alsNaechstes: { rezeptversionId, grund: 'nochmal' },
			tipp: null
		});
		trinken(giang, alte);
		expect(giang.stand(), `${art}, die beste`).toMatchObject(nochmal(alte));
		giang.trinken();
		expect(giang.stand().alsNaechstes, `${art}, danach gut`).toBeNull();
		trinken(giang, neue);
		expect(giang.stand(), `${art}, eine neue`).toMatchObject(nochmal(neue));
		trinken(giang, alte);
		expect(giang.stand(), `${art}, erst wieder die beste`).toMatchObject(nochmal(alte));

		const abgelegt = giang.vonClaude({ temperatur: 91 });
		if (abgelegt.ergebnis !== 'gespeichert') throw new Error(`Es kam ${abgelegt.ergebnis}`);
		const claudes = abgelegt.rezeptversionId;
		expect(giang.stand(), `${art}, Claudes Tipp wartet`).toMatchObject(nochmal(alte));
		giang.trinken();
		const tipp = { rezeptversionId: claudes };
		expect(giang.stand()).toMatchObject({ ...nochmal(neue), tipp });
		trinken(giang, claudes);
		expect(giang.stand(), `${art}, Claudes Tipp bleibt`).toMatchObject({
			alsNaechstes: null,
			tipp
		});
		urteil(giang.trinken(claudes), 'besser');
		trinken(giang, claudes);
		expect(giang.stand(), `${art}, Claudes ist die beste`).toMatchObject(nochmal(claudes));
	}

	const giang = mitTipps();
	const neue = heisserVersuch(giang);
	const shotId = giang.trinken(neue, { laufzeit: 20 });
	zaehlenLassen({ shotId, jetzt: spaeter() });
	expect(giang.stand().alsNaechstes, 'zählt doch').toBeNull();
	const danach = giang.trinken(giang.versuch(17));
	expect(urteil(danach, 'besser').ergebnis).toBe('gespeichert');
	shotAendern({ id: danach, keinShot: true });
	expect(giang.stand()).toMatchObject({
		beste: { id: giang.alte },
		alsNaechstes: null,
		tipp: { art: 'duell-offen', shotId }
	});
	urteil(shotId, 'schlechter');
	expect(giang.stand().alsNaechstes).toEqual({
		rezeptversionId: shot(danach)?.rezeptversionId,
		grund: 'nochmal'
	});
});
