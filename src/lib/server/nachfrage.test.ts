import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbankStarten } from './datenbank';
import { datenbankSchliessen } from './datenbank/vorbereitung';
import { mitNachfragen, nachfrage, shotAendernUndNaechstesNennen, vorgemerkt } from './nachfrage';
import {
	bestellen,
	bestellungBeenden,
	duell,
	duelle,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezeptversionen,
	shotAendern,
	ueberblick,
	zaehlenLassen
} from './rezeptbuch';
import {
	eingemahlen,
	mitDuellen,
	mitTipps,
	spaeter,
	urteil,
	verunglueckt
} from './rezeptbuch/vorbereitung';
import { stand } from './theke';
import { TAG } from '#lib/dauer.ts';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(datenbankSchliessen);

function mitVersuch(ertrag?: number) {
	const { giang } = eingemahlen();
	return giang.trinken(giang.versuch(17), ertrag === undefined ? {} : { ertrag });
}

function neuePackungEinmahlen(
	bohneId: number,
	packungId: number,
	helena: ReturnType<typeof mitTipps>['helena']
) {
	helena.trinken();
	packungLeer({ packungId, jetzt: spaeter() });
	const naechste = packungSpeichern({ bohneId, jetzt: spaeter() });
	packungOeffnen({ packungId: naechste, jetzt: spaeter() });
	helena.trinken();
}

const DUELLE = {
	'vergleich-passt': () => mitVersuch(),
	'menge-verfehlt': () => mitVersuch(50),
	'neue-packung': () => {
		const { bohneId, packungId, giang, helena } = eingemahlen();
		neuePackungEinmahlen(bohneId, packungId, helena);
		return giang.trinken(giang.versuch(17));
	},
	mitgerueckt: () => {
		const { giang } = eingemahlen();
		for (const laufzeit of [22, 22]) giang.trinken(giang.besteId(), { laufzeit });
		giang.annehmen();
		return giang.trinken(giang.versuch(17), { laufzeit: null });
	}
};

type Fall = {
	grund: keyof typeof DUELLE;
	gefragt: boolean;
	kuerzel?: 'H';
	nach?: number;
	danach?: (shotId: string) => void;
};

test.each<Fall>([
	{ grund: 'vergleich-passt', gefragt: true },
	{ grund: 'menge-verfehlt', gefragt: true },
	{ grund: 'menge-verfehlt', gefragt: false, kuerzel: 'H' },
	{ grund: 'menge-verfehlt', gefragt: false, nach: 2 * TAG + 1 },
	{ grund: 'vergleich-passt', gefragt: false, danach: verunglueckt },
	{ grund: 'neue-packung', gefragt: false },
	{ grund: 'mitgerueckt', gefragt: false }
])(
	'gefragt wird nach einem Duell nur die Person selbst und nur, solange die Antwort etwas ändert: %o',
	({ grund, gefragt, kuerzel = 'G', nach = 0, danach }) => {
		const shotId = DUELLE[grund]();
		const jetzt = new Date(spaeter().getTime() + nach);
		expect(duell(shotId, jetzt)?.zaehltGrund).toBe(grund);
		danach?.(shotId);

		expect(nachfrage({ kuerzel, shotId }, jetzt)?.art === 'duell').toBe(gefragt);
		const blasen = mitNachfragen(stand(jetzt), jetzt)
			.personen.filter((person) => person.kuerzel === kuerzel)
			.map(({ nachfragen }) => nachfragen);
		expect(blasen).toMatchObject([{ duell: gefragt ? { shotId } : null, regler: null }]);
	}
);

const BIS_DAHIN: Record<
	string,
	{ vorgemerkte: 'neue' | 'alte' | 'duell'; nach?: number; geschieht?: (lage: Lage) => void }
> = {
	'nach dem Annehmen eines Tipps die neue Version': { vorgemerkte: 'neue' },
	'nach dem nächsten gültigen Shot der besten wieder die beste': {
		vorgemerkte: 'alte',
		geschieht: ({ giang }) => giang.trinken()
	},
	'bei einem offenen Duell dessen Shot': {
		vorgemerkte: 'duell',
		geschieht: ({ giang, neue }) => giang.trinken(neue)
	},
	'nach „Weiß nicht mehr“ die unentschiedene, auch nach einem Shot der besten': {
		vorgemerkte: 'neue',
		geschieht: ({ giang, neue }) => {
			urteil(giang.trinken(neue), 'weiss-nicht-mehr');
			giang.trinken();
		}
	},
	'nach einem verlorenen Duell die beste': {
		vorgemerkte: 'alte',
		geschieht: ({ giang, neue }) => urteil(giang.trinken(neue), 'schlechter')
	},
	'bei einem Vergleichs-Shot, der über 7 Tage alt ist, die beste': {
		vorgemerkte: 'alte',
		nach: 8 * TAG
	}
};

test.each(Object.entries(BIS_DAHIN))(
	'vorgemerkt ist %s',
	(_, { vorgemerkte, nach = 0, geschieht }) => {
		const giang = mitTipps();
		giang.regeln(-1, null);
		const angenommen = giang.probieren();
		if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
		const { rezeptversionId: neue } = angenommen;
		geschieht?.({ giang, neue });

		const jetzt = new Date(spaeter().getTime() + nach);
		const offener = duelle(giang.wahl, jetzt)[0]?.shotId;
		const erwartet = {
			neue: { art: 'version', rezeptversionId: neue },
			alte: { art: 'version', rezeptversionId: giang.alte },
			duell: { art: 'duell', shotId: offener }
		};
		expect(vorgemerkt(giang.wahl, jetzt)).toEqual(erwartet[vorgemerkte]);
	}
);

const VOR_DER_WAHL: Record<string, (lage: Lage) => void> = {
	'mit einem angenommenen Tipp': () => {},
	'nach „Weiß nicht mehr“': ({ giang, neue }) => {
		urteil(giang.trinken(neue), 'weiss-nicht-mehr');
	},
	'mit einem offenen Duell von davor': ({ giang, neue }) => {
		giang.trinken(neue);
	}
};

test.each(Object.entries(VOR_DER_WAHL))(
	'von Hand zur besten gewählt ist sie %s vorgemerkt, ein Duell von danach wird gefragt',
	(_, geschieht) => {
		const giang = mitTipps();
		giang.regeln(-1, null);
		const angenommen = giang.probieren();
		if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
		geschieht({ giang, neue: angenommen.rezeptversionId });

		const erste = rezeptversionen(giang.wahl).at(-1)?.id ?? 0;
		for (const rezeptversionId of [erste, giang.alte]) {
			expect(giang.waehlen(rezeptversionId)).toBe('gewechselt');
			expect(vorgemerkt(giang.wahl, spaeter())).toEqual({ art: 'version', rezeptversionId });
		}
		for (const { shotId: id } of duelle(giang.wahl, spaeter())) {
			const jetzt = spaeter();
			expect(
				shotAendernUndNaechstesNennen({ id, verunglueckt: true, jetzt }).alsNaechstes
			).toBeNull();
			expect(vorgemerkt(giang.wahl, jetzt)).toEqual({
				art: 'version',
				rezeptversionId: giang.alte
			});
		}

		giang.trinken();
		const shotId = giang.trinken(giang.versuch(17));
		expect(vorgemerkt(giang.wahl, spaeter())).toEqual({ art: 'duell', shotId });
	}
);

type Hinweislage = {
	lauf?: { laufzeit: number };
	version?: 'neue' | 'beste';
	davor?: (giang: ReturnType<typeof mitTipps>) => void;
	danach?: (shot: { shotId: string; giang: ReturnType<typeof mitTipps> }) => void;
	kuerzel?: 'H';
	nach?: number;
	hinweis: object | null;
	blase?: null;
};

const ZU_SCHNELL = { laufzeit: 15 };
const ZU_LANGSAM = { laufzeit: 60 };
const SCHNELL_IM_DUELL = { art: 'auffaellig', richtung: 'zu-schnell', kannDochZaehlen: true };
const LANGSAM_OHNE_DUELL = { art: 'auffaellig', richtung: 'zu-langsam', kannDochZaehlen: false };
const VERUNGLUECKT = { art: 'verunglueckt' };

const HINWEISE: Record<string, Hinweislage> = {
	'zu schnell im Duell': { lauf: ZU_SCHNELL, hinweis: SCHNELL_IM_DUELL },
	'zu langsam ohne Duell': { lauf: ZU_LANGSAM, version: 'beste', hinweis: LANGSAM_OHNE_DUELL },
	'im Duell auffällig, aber ohne Richtung, weil sich die Laufzeit geändert hat': {
		lauf: ZU_SCHNELL,
		danach: ({ shotId }) => shotAendern({ id: shotId, laufzeit: 30 }),
		hinweis: { ...SCHNELL_IM_DUELL, richtung: null }
	},
	'zu schnell im Duell, das wegen einer neuen Packung nicht zählt': {
		davor: ({ bohneId, packungId, helena }) => neuePackungEinmahlen(bohneId, packungId, helena),
		lauf: ZU_SCHNELL,
		hinweis: { ...SCHNELL_IM_DUELL, kannDochZaehlen: false }
	},
	verunglückt: { danach: ({ shotId }) => verunglueckt(shotId), hinweis: VERUNGLUECKT },
	'verunglückt und schon wieder bestellt': {
		danach: ({ shotId, giang }) => {
			verunglueckt(shotId);
			bestellen({ ...giang.wahl, jetzt: spaeter() });
		},
		hinweis: VERUNGLUECKT,
		blase: null
	},
	'verunglückt nach „War kein Shot“ zum jüngeren': {
		danach: ({ shotId, giang }) => {
			verunglueckt(shotId);
			shotAendern({ id: giang.trinken(), keinShot: true });
		},
		hinweis: VERUNGLUECKT
	},
	unauffällig: { hinweis: null },
	'nach „Zählt doch“': {
		lauf: ZU_SCHNELL,
		danach: ({ shotId }) => zaehlenLassen({ shotId, jetzt: spaeter() }),
		hinweis: null
	},
	'auffällig vor dem nächsten Shot': {
		lauf: ZU_SCHNELL,
		danach: ({ giang }) => giang.trinken(),
		hinweis: null
	},
	'auffällig vor 48 Stunden': { lauf: ZU_SCHNELL, nach: 2 * TAG + 1, hinweis: null },
	'verunglückt vor 48 Stunden': {
		danach: ({ shotId }) => verunglueckt(shotId),
		nach: 2 * TAG + 1,
		hinweis: null
	},
	'für die andere Person': { lauf: ZU_SCHNELL, kuerzel: 'H', hinweis: null },
	'verunglückt ohne offene Packung': {
		danach: ({ shotId, giang }) => {
			verunglueckt(shotId);
			packungLeer({ packungId: giang.packungId, jetzt: spaeter() });
		},
		hinweis: null
	}
};

test.each(Object.entries(HINWEISE))(
	'der Hinweis zum jüngsten Shot stimmt: %s',
	(_, { lauf = {}, version = 'neue', davor, danach, kuerzel = 'G', nach = 0, hinweis, blase }) => {
		const giang = mitTipps();
		giang.regeln(-1, null);
		const angenommen = giang.probieren();
		if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
		davor?.(giang);
		const shotId = giang.trinken(
			version === 'neue' ? angenommen.rezeptversionId : giang.alte,
			lauf
		);
		for (const { id } of ueberblick(spaeter()).flatMap(({ bestellungen }) => bestellungen)) {
			bestellungBeenden({ bestellungId: id, jetzt: spaeter() });
		}
		danach?.({ shotId, giang });
		const jetzt = new Date(spaeter().getTime() + nach);

		const offene = nachfrage({ kuerzel, shotId }, jetzt);
		expect(offene?.art === 'hinweis' ? offene.hinweis : null).toEqual(hinweis);
		const person = mitNachfragen(stand(jetzt), jetzt).personen.find(
			(eine) => eine.kuerzel === kuerzel
		);
		const erwartet = blase === null || !hinweis ? null : { shotId, ...hinweis };
		if (erwartet) expect(person?.nachfragen.hinweis).toMatchObject(erwartet);
		else expect(person?.nachfragen.hinweis).toBeNull();
	}
);

test('mehr als 40 jüngere Shots anderer Rezepte verdecken keinen Hinweis', () => {
	const giang = mitTipps();
	giang.regeln(-1, null);
	const angenommen = giang.probieren();
	if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
	const shotId = giang.trinken(angenommen.rezeptversionId, ZU_SCHNELL);
	const espresso = mitDuellen('G', giang.bohneId, { getraenk: 'espresso' });
	for (let zahl = 0; zahl < 41; zahl++) espresso.trinken();

	const jetzt = spaeter();
	expect(nachfrage({ kuerzel: 'G', shotId }, jetzt)).toMatchObject({ hinweis: SCHNELL_IM_DUELL });
	expect(mitNachfragen(stand(jetzt), jetzt).personen[0]?.nachfragen.hinweis).toMatchObject({
		shotId,
		...SCHNELL_IM_DUELL
	});
});

type Lage = { giang: ReturnType<typeof mitTipps>; neue: number };
