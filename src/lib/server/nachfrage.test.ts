import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from './datenbank';
import { mitNachfragen, nachfrage, vorgemerkt } from './nachfrage';
import { duell, duelle, packungLeer, packungOeffnen, packungSpeichern } from './rezeptbuch';
import {
	eingemahlen,
	mitTipps,
	spaeter,
	STUNDE,
	urteil,
	verunglueckt
} from './rezeptbuch/vorbereitung';
import { stand } from './theke';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const TAG = 24 * STUNDE;

function mitVersuch(ertrag?: number) {
	const { giang } = eingemahlen();
	return giang.trinken(giang.versuch(17), ertrag === undefined ? {} : { ertrag });
}

const DUELLE = {
	'vergleich-passt': () => mitVersuch(),
	'menge-verfehlt': () => mitVersuch(50),
	'neue-packung': () => {
		const { bohneId, packungId, giang, helena } = eingemahlen();
		helena.trinken();
		packungLeer({ packungId, jetzt: spaeter() });
		const naechste = packungSpeichern({ bohneId, jetzt: spaeter() });
		packungOeffnen({ packungId: naechste, jetzt: spaeter() });
		helena.trinken();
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

		expect(nachfrage({ kuerzel, shotId }, jetzt)?.shotId).toBe(gefragt ? shotId : undefined);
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

type Lage = { giang: ReturnType<typeof mitTipps>; neue: number };
