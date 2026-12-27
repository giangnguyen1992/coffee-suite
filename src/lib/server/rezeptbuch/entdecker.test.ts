import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { STUNDE } from '#lib/dauer.ts';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	bestellen,
	naechsteVersion,
	neuesZielUebernehmen,
	nochmalAngebot,
	nochmalAnnehmen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezeptversion,
	tippAblegen,
	tippAnnehmen
} from './index';
import {
	bestellt,
	mitTipps,
	nichtEingemahlen,
	rezeptAn,
	spaeter,
	urteil,
	verunglueckt
} from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type MitTipps = ReturnType<typeof mitTipps>;

const HELENAS_BESTELLUNG = 2;

function aufDieMaschine({ bohneId }: MitTipps, rezeptversionId: number): void {
	const weiteres = { rezeptversionId, uebernehmen: HELENAS_BESTELLUNG, jetzt: spaeter() };
	bestellt('G', bohneId, 'milchgetraenk', weiteres);
}

test('Tipp und Vorschlag im Entdecker-Modus ersetzen einander, und gewinnt eine andere Version, wartet keiner mehr', () => {
	const giang = mitTipps();
	const ablegen = {
		tipp: (temperatur: number) => {
			const abgelegter = giang.vonClaude({ temperatur });
			if (abgelegter.ergebnis !== 'gespeichert') throw new Error(`Es kam ${abgelegter.ergebnis}`);
			return abgelegter.rezeptversionId;
		},
		entdecker: (temperatur: number) => giang.mutig({ temperatur })
	};
	const wartende = () => {
		const { tipp, entdecker } = giang.stand();
		const claudes = tipp?.art === 'tipp' && tipp.von === 'claude' ? tipp : null;
		return { tipp: claudes?.rezeptversionId, entdecker: entdecker?.rezeptversionId };
	};

	for (const [alte, neue] of [
		['tipp', 'entdecker'],
		['entdecker', 'tipp']
	] as const) {
		const nieProbierter = ablegen[alte](80);
		const zweiter = ablegen[neue](81);
		expect(rezeptversion(nieProbierter)).toBeNull();
		expect(wartende()).toEqual({ tipp: undefined, entdecker: undefined, [neue]: zweiter });

		const probierter = ablegen[alte](82);
		urteil(giang.trinken(probierter), 'weiss-nicht-mehr');
		expect(wartende()).toMatchObject({ [alte]: probierter });
		const dritter = ablegen[neue](83);
		expect(rezeptversion(probierter)?.temperatur).toBe(82);
		expect(wartende()).toEqual({ tipp: undefined, entdecker: undefined, [neue]: dritter });
	}

	giang.mutig({ temperatur: 84 });
	urteil(giang.trinken(giang.versuch(17)), 'besser');
	expect(wartende()).toEqual({ tipp: undefined, entdecker: undefined });
});

const VORHER_DRAN: Record<string, (giang: MitTipps) => void> = {
	'die beste': () => {},
	'die verunglückte beste': (giang) => verunglueckt(giang.trinken()),
	'das „nochmal“ einer anderen Version': (giang) => {
		urteil(giang.trinken(giang.versuch(17)), 'weiss-nicht-mehr');
	},
	'ein ruhender Sieg': (giang) => {
		const sieg = giang.trinken(giang.versuch(17));
		urteil(sieg, 'besser');
		urteil(giang.trinken(giang.versuch(16)), 'schlechter');
		verunglueckt(sieg);
	},
	'ein angenommener Tipp': (giang) => {
		giang.regeln(-1, null);
		giang.probieren();
	},
	'eine Änderung von Hand': (giang) => void giang.versuch(17)
};

test.each(Object.entries(VORHER_DRAN))(
	'ein Versuch kommt nie von selbst dran und verdeckt nichts: %s',
	(_, vorbereiten) => {
		const giang = mitTipps();
		vorbereiten(giang);
		const dran = () => {
			const { rezeptversion: naechste, grund } = naechsteVersion(giang.wahl, spaeter()) ?? {};
			return { id: naechste?.id, grund };
		};
		const vorher = dran();
		const versuch = giang.mutig({ temperatur: 80, mahlgrad: 15 });
		expect(dran(), 'nach dem Ablegen').toEqual(vorher);

		expect(giang.probieren(giang.entdecker().kennung).ergebnis).toBe('angenommen');
		aufDieMaschine(giang, versuch);
		expect(dran(), 'nach „Probieren“').toEqual(vorher);

		const erster = giang.trinken(versuch);
		expect(dran(), 'ohne Urteil').toEqual(vorher);
		urteil(erster, 'weiss-nicht-mehr');
		expect(dran(), 'nach „weiß nicht mehr“').toEqual(vorher);
		verunglueckt(erster);
		expect(dran(), 'nach „verunglückt“').toEqual(vorher);

		urteil(giang.trinken(versuch), 'schlechter');
		expect(dran(), 'nach verlorenem Duell').toEqual(vorher);

		const sieg = giang.trinken(versuch);
		urteil(sieg, 'besser');
		expect(dran()).toEqual({ id: versuch, grund: 'beste' });
		verunglueckt(sieg);
		expect(dran(), 'nach zurückgenommenem Sieg').toEqual(vorher);
	}
);

test('probieren geht erst, wenn das Duell zählen würde', () => {
	const annehmen = (wahl: MitTipps['wahl'], entdecker: MitTipps['entdecker'], jetzt = spaeter()) =>
		tippAnnehmen({ ...wahl, kennung: entdecker().kennung, jetzt });
	const erwarten = (
		{ wahl, entdecker }: Pick<MitTipps, 'wahl' | 'entdecker'>,
		grund: ReturnType<MitTipps['entdecker']>['wartet']
	) => {
		expect(entdecker().wartet).toBe(grund);
		const ergebnis = grund === null ? 'angenommen' : 'ueberholt';
		expect(annehmen(wahl, entdecker).ergebnis, String(grund)).toBe(ergebnis);
	};

	const { giang: frischer, bohneId } = nichtEingemahlen();
	const wahl = { kuerzel: 'G', bohneId, getraenk: 'milchgetraenk' } as const;
	const entdecker = () => {
		const wartender = frischer.stand().entdecker;
		if (!wartender) throw new Error('Es wartet kein Vorschlag im Entdecker-Modus');
		return wartender;
	};
	const mutig = { entdecker: { erwarteteLaufzeit: 12 }, begruendung: 'Turbo', temperatur: 93 };
	tippAblegen({ ...wahl, ...mutig, jetzt: spaeter() });
	erwarten({ wahl, entdecker }, 'nicht-eingemahlen');
	frischer.passtSo();
	erwarten({ wahl, entdecker }, 'kein-vergleich');
	frischer.trinken();
	erwarten({ wahl, entdecker }, null);

	const giang = mitTipps();
	const { packungId, helena } = giang;
	giang.mutig({ temperatur: 80 });
	erwarten(giang, null);
	const nachZehnTagen = new Date(spaeter().getTime() + 10 * 24 * STUNDE);
	expect(annehmen(giang.wahl, giang.entdecker, nachZehnTagen).ergebnis).toBe('angenommen');
	for (const laufzeit of [22, 22]) giang.trinken(undefined, { laufzeit });
	giang.annehmen();
	erwarten(giang, 'mitgerueckt');
	giang.trinken();
	erwarten(giang, null);

	packungLeer({ packungId, jetzt: spaeter() });
	const neue = packungSpeichern({ bohneId: giang.bohneId, jetzt: spaeter() });
	packungOeffnen({ packungId: neue, jetzt: spaeter() });
	erwarten(giang, 'nicht-eingemahlen');
	helena.passtSo();
	erwarten(giang, 'neue-packung');
});

test('gewinnt der Versuch, beginnt das Feintuning von vorn, und eine geänderte Antwort nimmt alles zurück', () => {
	const giang = mitTipps();
	giang.regeln(null, 1);
	const versuch = giang.mutig({ temperatur: 90 }, 45);
	const stand = () => {
		const { entdecker: _, ...ohneVorschlag } = giang.stand();
		return ohneVorschlag;
	};
	const vorher = stand();

	const sieg = giang.trinken(versuch, { laufzeit: 45 });
	expect(stand()).toEqual(vorher);
	urteil(sieg, 'besser');
	expect(giang.stand()).toMatchObject({
		beste: { id: versuch, istVersuch: false, ueblicheLaufzeit: { laufzeit: 45, ertrag: 32.4 } },
		alsNaechstes: null,
		tipp: { art: 'regler-fehlen', shotId: sieg },
		entdecker: null
	});
	urteil(sieg, 'schlechter');
	expect(stand()).toEqual(vorher);
	giang.waehlen(versuch);
	expect(stand().beste.ueblicheLaufzeit).toEqual(vorher.beste.ueblicheLaufzeit);

	const andere = mitTipps();
	const verfehlter = andere.mutig({ temperatur: 90 }, 45);
	const zuViel = andere.trinken(verfehlter, { laufzeit: 45, ertrag: 50 });
	expect(andere.stand().mengenhinweis).toBeNull();
	urteil(zuViel, 'besser');
	const ziel = neuesZielUebernehmen({ shotId: zuViel, jetzt: spaeter() });
	expect(ziel.ergebnis).toBe('gespeichert');
	expect(andere.stand()).toMatchObject({
		beste: { ertrag: 50, temperatur: 90, ueblicheLaufzeit: { laufzeit: 45, ertrag: 50 } },
		alsNaechstes: { grund: 'kein-vergleich' }
	});
	expect(rezeptversion(verfehlter)?.istVersuch).toBe(false);
	const mitDemZiel = andere.trinken(undefined, { laufzeit: 45 });
	expect(andere.tipp()).toEqual({ art: 'regler-fehlen', shotId: mitDemZiel });
});

test('verliert der Versuch dreimal, bleiben Tipp, beste Version und übliche Laufzeit, wie sie waren', () => {
	const giang = mitTipps();
	giang.regeln(null, 1);
	const vorher = giang.stand();
	expect(vorher.tipp).toMatchObject({ von: 'regeln', temperatur: 90 });
	expect(vorher.beste.ueblicheLaufzeit).toEqual({ laufzeit: 30, ertrag: 32.4 });

	const versuch = giang.mutig({ temperatur: 90 }, 12);
	for (const antwort of ['schlechter', 'gleich', 'schlechter'] as const) {
		urteil(giang.trinken(versuch, { laufzeit: 12 }), antwort);
		expect(giang.stand()).toEqual(vorher);
	}
	const angenommener = giang.probieren();
	expect(angenommener).toMatchObject({ ergebnis: 'angenommen' });
	expect(angenommener).not.toMatchObject({ rezeptversionId: versuch });
});

test('ein Versuch legt keinen Vorschlag zum Mitrücken an, beendet keinen und zählt auch danach nicht mit', () => {
	const giang = mitTipps();
	const versuch = giang.mutig({ temperatur: 80 }, 12);
	for (const laufzeit of [12, 12]) giang.trinken(versuch, { laufzeit });
	expect(giang.striche()).toBeNull();
	giang.trinken(undefined, { laufzeit: 22 });
	expect(giang.striche()).toBeNull();
	giang.trinken(undefined, { laufzeit: 22 });
	expect(giang.striche()).toBe(-1);
	giang.trinken(versuch, { laufzeit: 30 });
	expect(giang.striche()).toBe(-1);
});

test.each([
	{ antwort: 'schlechter', laufzeit: 14, zeit: 'zu-schnell', mahlgrad: 15 },
	{ antwort: 'gleich', laufzeit: 19.9, zeit: 'zu-schnell', mahlgrad: 16 },
	{ antwort: 'gleich', laufzeit: 30.1, zeit: 'zu-langsam', mahlgrad: 18 },
	{ antwort: 'schlechter', laufzeit: 22, ertrag: 40, zeit: 'zu-schnell', mahlgrad: 16 },
	{ antwort: 'schlechter', laufzeit: 14, gemahlen: 20, zeit: 'zu-schnell', mahlgrad: 18 },
	{ antwort: 'schlechter', laufzeit: 20 },
	{ antwort: 'schlechter', laufzeit: 30 },
	{ antwort: 'schlechter', laufzeit: null },
	{ antwort: 'besser', laufzeit: 14 },
	{ antwort: 'weiss-nicht-mehr', laufzeit: 14 }
] as const)('„Nochmal“ nach %o', ({ antwort, laufzeit, zeit, mahlgrad, ...gemessen }) => {
	const giang = mitTipps();
	const versuch = giang.mutig({ mahlgrad: 17, verhaeltnis: 2 }, 25);
	const { ertrag = 36, gemahlen = 17 } = { ertrag: undefined, gemahlen: undefined, ...gemessen };
	const shotId = giang.trinken(versuch, { laufzeit, ertrag, mahlgrad: gemahlen });
	urteil(shotId, antwort);
	const angebot = nochmalAngebot(shotId, spaeter());
	if (zeit === undefined) return expect(angebot).toBeNull();

	expect(angebot).toMatchObject({ zeit, mahlgrad, erwarteteLaufzeit: (25 * ertrag) / 36 });
	const annehmen = () =>
		nochmalAnnehmen({ shotId, kennung: angebot?.kennung ?? '', jetzt: spaeter() });
	expect(annehmen()).toMatchObject({ ergebnis: 'angenommen', istProbierbar: true });
	expect(annehmen()).toEqual({ ergebnis: 'ueberholt' });
	expect(giang.entdecker()).toMatchObject({
		mahlgrad,
		erwarteteLaufzeit: 25,
		begruendung: 'Mehr Süße',
		vonClaude: false
	});
});

test.each([{ mitOffenemVorschlag: false }, { mitOffenemVorschlag: true }])(
	'von Hand am Versuch gilt der Mahlgrad nur für ihn: %o',
	({ mitOffenemVorschlag }) => {
		const giang = mitTipps();
		const espresso = rezeptAn('G', giang.bohneId, { getraenk: 'espresso', abstand: 1 });
		if (mitOffenemVorschlag) {
			for (const laufzeit of [22, 22]) giang.trinken(undefined, { laufzeit });
		}
		const andere = () => [giang.mahlgrad(), giang.helena.mahlgrad(), espresso.mahlgrad()];
		const vorher = { mahlgrade: andere(), striche: giang.striche() };
		const versuch = giang.mutig({ temperatur: 80, mahlgrad: 15 });
		aufDieMaschine(giang, versuch);

		const eingetragener = giang.eintragen(14, { rezeptversionId: versuch });
		if (eingetragener.ergebnis !== 'nur-dieses-rezept') throw new Error(eingetragener.ergebnis);
		const { rezeptversionId } = eingetragener;
		expect(rezeptversion(rezeptversionId)).toMatchObject({
			mahlgrad: 14,
			temperatur: 80,
			herkunft: 'entdecker',
			begruendung: 'Mehr Süße',
			erwarteteLaufzeit: 25,
			istVersuch: true,
			istBeste: false
		});
		expect({ mahlgrade: andere(), striche: giang.striche() }).toEqual(vorher);

		aufDieMaschine(giang, rezeptversionId);
		const naechste = bestellen({ ...giang.wahl, jetzt: spaeter() });
		expect(naechste).toMatchObject({ bestellung: { rezeptversionId: giang.alte } });
	}
);
