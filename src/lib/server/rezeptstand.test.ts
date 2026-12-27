import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbankStarten } from './datenbank';
import { datenbankSchliessen, nurLesen } from './datenbank/vorbereitung';
import { mitNachfragen, nachfrage, vorgemerkt } from './nachfrage';
import {
	figurWaehlen,
	neuesZielUebernehmen,
	nimmtReglerAn,
	reglerSetzen,
	rezeptversionen,
	shot,
	shotAendern
} from './rezeptbuch';
import {
	bestellt,
	mitTipps,
	nichtEingemahlen,
	rezeptLesen,
	spaeter,
	urteil,
	verunglueckt
} from './rezeptbuch/vorbereitung';
import {
	dosisAendern,
	mahlgradAendern,
	rezeptseite,
	versionsseite,
	type Versionsergebnis
} from './rezeptstand';
import { mahlgradEintragen, stand } from './theke';
import { aenderungssatz } from '../rezeptsaetze';
import { shotdetails, verlaufsstand } from './verlaufsstand';
import { STUNDE, TAG } from '#lib/dauer.ts';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(datenbankSchliessen);

type Geaendertes = Pick<ReturnType<typeof mitTipps>, 'wahl' | 'packung'>;
type Aendern = (rezept: Geaendertes, rezeptversionId: number) => ReturnType<typeof dosisAendern>;

const ACHT_TAGE = 8 * TAG;

const AENDERUNGEN: Record<string, Aendern> = {
	'neue Dosis': ({ wahl }, rezeptversionId) =>
		dosisAendern({ ...wahl, rezeptversionId, dosis: 17.5 }, spaeter()),
	'eigener Mahlgrad': ({ wahl, packung }, rezeptversionId) => {
		const { id: packungId, letzteAenderung, eingemahlen } = packung();
		const aenderungId = letzteAenderung?.id ?? null;
		const muehle = { packungId, aenderungId, vorschlagId: null, eingemahlen };
		return mahlgradAendern({ ...wahl, rezeptversionId, muehle, mahlgrad: 25 }, spaeter());
	}
};

test.each(Object.entries(AENDERUNGEN))(
	'%s: vorgemerkt bis zum nächsten Shot davon oder von der besten, ohne mögliches Duell sofort die beste',
	(art, aendern) => {
		const giang = mitTipps();
		const juengsteId = () => rezeptversionen(giang.wahl)[0]?.id ?? 0;
		const naechste = (nach = 0) => vorgemerkt(giang.wahl, new Date(spaeter().getTime() + nach));
		const aelteres = giang.trinken(giang.versuch(17));
		const wartendeNach = (antworten: () => void) => {
			antworten();
			return nachfrage({ kuerzel: 'G', shotId: aelteres }, spaeter())?.wartendeId;
		};
		const markieren = (verunglueckt: boolean) => () =>
			shotAendern({ id: aelteres, verunglueckt, jetzt: spaeter() });
		expect(wartendeNach(() => {})).toBeNull();

		expect(aendern(giang, giang.alte)).toEqual({
			ergebnis: 'bereit'
		});
		const neue = juengsteId();
		expect(wartendeNach(markieren(true))).toBe(neue);
		expect(wartendeNach(markieren(false))).toBe(neue);
		expect(wartendeNach(() => urteil(aelteres, 'weiss-nicht-mehr'))).toBe(neue);
		expect(nachfrage({ kuerzel: 'G', shotId: aelteres }, spaeter())).toMatchObject({
			kommtNochmal: false,
			karte: { art: 'gemerkt' }
		});
		expect(wartendeNach(() => urteil(aelteres, 'besser'))).toBe(neue);
		expect(giang.besteId()).not.toBe(neue);
		expect(naechste()).toEqual({ art: 'version', rezeptversionId: neue });
		expect(naechste(ACHT_TAGE)).toEqual({ art: 'version', rezeptversionId: neue });

		expect(aendern(giang, giang.besteId())).toEqual({
			ergebnis: 'ueberholt'
		});
		expect(juengsteId()).toBe(neue);

		giang.trinken();
		expect(naechste()).toEqual({ art: 'version', rezeptversionId: giang.besteId() });
		const shotId = giang.trinken(neue);
		expect(naechste()).toMatchObject({ art: 'duell' });
		urteil(shotId, 'weiss-nicht-mehr');
		expect(nachfrage({ kuerzel: 'G', shotId }, spaeter())).toMatchObject({
			kommtNochmal: true,
			karte: { art: 'als-naechstes', grund: 'nochmal' }
		});

		const helena = { ...giang.helena, wahl: { ...giang.wahl, kuerzel: 'H' } };
		const ohneVergleich = helena.besteId();
		expect(aendern(helena, ohneVergleich)).toEqual({ ergebnis: 'jetzt-beste' });
		expect(helena.besteId()).not.toBe(ohneVergleich);

		const { giang: einmahlender, bohneId } = nichtEingemahlen();
		const wahl = { ...giang.wahl, bohneId };
		expect(aendern({ ...einmahlender, wahl }, einmahlender.besteId())).toEqual({
			ergebnis: art === 'neue Dosis' ? 'jetzt-beste' : 'mitgerueckt'
		});
		expect(vorgemerkt(wahl, spaeter())).toEqual({
			art: 'version',
			rezeptversionId: einmahlender.besteId()
		});

		const jetzt = new Date(spaeter().getTime() + STUNDE);
		const { bohneId: eingemahlene } = giang.wahl;
		const espresso = bestellt('H', eingemahlene, 'espresso', { jetzt });
		const gesehen = {
			bestellungId: espresso.id,
			rezeptversionId: espresso.rezeptversionId,
			aenderungId: giang.packung().letzteAenderung?.id ?? null,
			vorschlagId: null,
			eingemahlen: true
		};
		const { stand, ergebnis } = mahlgradEintragen({ gesehen, mahlgrad: 25, jetzt });
		expect({ ergebnis, nummer: stand.dran?.nummer }).toEqual({ ergebnis: 'umbestellt', nummer: 2 });
		expect(rezeptLesen('H', eingemahlene, 'espresso', jetzt).beste.nummer).toBe(2);
	}
);

test('trifft eine Änderung von Hand die Werte aus Claudes Tipp, entsteht keine zweite Version', () => {
	figurWaehlen('G', 'bohne');
	const mitTippVonClaude = (werte: { dosis: number } | { mahlgrad: number }) => {
		const giang = mitTipps();
		const abgelegt = giang.vonClaude(werte);
		if (abgelegt.ergebnis !== 'gespeichert') throw new Error(`Es kam ${abgelegt.ergebnis}`);
		const versionen = () => rezeptversionen(giang.wahl).map(({ id }) => id);
		return { giang, versionen, vorher: versionen(), tippId: abgelegt.rezeptversionId };
	};
	for (const [art, werte] of [
		['neue Dosis', { dosis: 17.5 }],
		['eigener Mahlgrad', { mahlgrad: 25 }]
	] as const) {
		const { giang, versionen, vorher } = mitTippVonClaude(werte);
		expect(AENDERUNGEN[art]?.(giang, giang.alte), art).toEqual({ ergebnis: 'claudes-tipp' });
		expect(versionen()).toEqual(vorher);
		expect(rezeptseite(giang.wahl, spaeter())?.tafel?.tipp).toMatchObject({
			tipp: { von: 'claude', ...werte },
			kennung: giang.angebot().kennung
		});
	}
	const name = { getraenk: 'milchgetraenk', bohne: 'Nordlicht', istOffen: true } as const;
	expect(aenderungssatz({ ergebnis: 'claudes-tipp' }, name)).toBe(
		'Das ist Claudes Tipp. Tipp auf „Probieren“.'
	);

	const { giang, versionen, vorher, tippId } = mitTippVonClaude({ mahlgrad: 25 });
	const jetzt = new Date(spaeter().getTime() + STUNDE);
	const { id: bestellungId } = bestellt('G', giang.bohneId, 'milchgetraenk', { jetzt });
	const gesehen = {
		bestellungId,
		rezeptversionId: giang.alte,
		aenderungId: giang.packung().letzteAenderung?.id ?? null,
		vorschlagId: null,
		eingemahlen: true
	};
	expect(mahlgradEintragen({ gesehen, mahlgrad: 25, jetzt })).toMatchObject({
		ergebnis: 'umbestellt',
		rezeptversionId: tippId
	});
	expect(versionen()).toEqual(vorher);
});

type Giang = ReturnType<typeof mitTipps>;
type Lage = { ergebnis: Versionsergebnis; geschieht: (giang: Giang) => number; nach?: number };

const ersteVon = ({ wahl }: Giang) => rezeptversionen(wahl).at(-1)?.id ?? 0;

const nachDuell =
	(antwort: Parameters<typeof urteil>[1], danach?: (shotId: string, giang: Giang) => void) =>
	(giang: Giang) => {
		const neue = giang.versuch(17);
		const shotId = giang.trinken(neue);
		urteil(shotId, antwort);
		danach?.(shotId, giang);
		return neue;
	};

const mitNeuemZiel = (giang: Giang) => {
	const neue = giang.versuch(17);
	const shotId = giang.trinken(neue, { ertrag: 50 });
	urteil(shotId, 'besser');
	neuesZielUebernehmen({ shotId, jetzt: spaeter() });
	return neue;
};

const LAGEN: Lage[] = [
	{ ergebnis: 'als-naechstes', geschieht: (giang) => giang.versuch(17) },
	{
		ergebnis: 'als-naechstes',
		geschieht: nachDuell('weiss-nicht-mehr')
	},
	{
		ergebnis: 'duell-offen',
		geschieht: (giang) => {
			const neue = giang.versuch(17);
			giang.trinken(neue);
			return neue;
		}
	},
	{ ergebnis: 'gewonnen', geschieht: nachDuell('besser') },
	{ ergebnis: 'gewonnen-mit-neuem-ziel', geschieht: mitNeuemZiel },
	{ ergebnis: 'gleichstand', geschieht: nachDuell('gleich') },
	{ ergebnis: 'verloren', geschieht: nachDuell('schlechter') },
	{
		ergebnis: 'ohne-urteil',
		geschieht: nachDuell('besser', (shotId, giang) => {
			verunglueckt(shotId);
			giang.waehlen(ersteVon(giang));
		})
	},
	{
		ergebnis: 'im-duell-gewonnen',
		geschieht: (giang) => {
			mitNeuemZiel(giang);
			return giang.besteId();
		}
	},
	{
		ergebnis: 'nie-getrunken',
		geschieht: (giang) => {
			const neue = giang.versuch(17);
			giang.trinken();
			return neue;
		}
	},
	{
		ergebnis: 'start',
		geschieht: (giang) => {
			const erste = ersteVon(giang);
			giang.waehlen(erste);
			giang.trinken();
			return erste;
		}
	},
	{ ergebnis: 'ohne-duell', geschieht: ({ alte }) => alte }
];

test.each(LAGEN)('das Ergebnis einer Rezeptversion: $ergebnis', ({ ergebnis, geschieht }) => {
	const gefragte = geschieht(mitTipps());
	expect(versionsseite(gefragte, spaeter())?.angaben.ergebnis).toBe(ergebnis);
});

test('kein lesender Weg schreibt, auch nicht die Frage, ob ein Shot noch Regler annimmt', () => {
	const giang = mitTipps();
	const { wahl, erster } = giang;
	const helena = giang.helena.trinken(giang.helena.besteId(), { laufzeit: 60 });
	const jetzt = spaeter();
	const genau = new Date((shot(erster)?.zeitpunkt.getTime() ?? 0) + 2 * TAG);
	const danach = new Date(genau.getTime() + 1);
	const regler = { shotId: erster, staerke: 1, geschmack: null };
	figurWaehlen('G', 'bohne');
	nurLesen(true);

	expect(nimmtReglerAn(erster, genau)).toBe(true);
	expect(nimmtReglerAn(erster, danach)).toBe(false);
	expect(nachfrage({ kuerzel: 'G', shotId: erster }, jetzt)?.art).toBe('regler');
	expect(mitNachfragen(stand(jetzt), jetzt).personen).toMatchObject([
		{ nachfragen: { regler: { shotId: erster } } },
		{ nachfragen: { regler: { shotId: helena } } }
	]);
	expect(rezeptseite(wahl, jetzt)?.tafel?.kopf.id).toBe(giang.alte);
	expect(versionsseite(giang.alte, jetzt)?.shots).toHaveLength(1);
	expect(verlaufsstand({ hoechstens: 9 }, jetzt).eintraege).toHaveLength(2);
	expect(shotdetails(erster, jetzt)?.id).toBe(erster);
	expect(() => reglerSetzen({ ...regler, jetzt })).toThrow('readonly');

	nurLesen(false);
	expect(reglerSetzen({ ...regler, jetzt: genau })).toBe('gespeichert');
	expect(reglerSetzen({ ...regler, jetzt: danach })).toBe('geschlossen');
});
