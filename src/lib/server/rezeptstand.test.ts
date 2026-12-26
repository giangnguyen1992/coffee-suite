import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from './datenbank';
import { nachfrage, vorgemerkt } from './nachfrage';
import { neuesZielUebernehmen, rezeptversionen, shotAendern } from './rezeptbuch';
import {
	bestellt,
	mitTipps,
	nichtEingemahlen,
	rezeptLesen,
	spaeter,
	STUNDE,
	urteil,
	verunglueckt
} from './rezeptbuch/vorbereitung';
import {
	aufIstAktivEintragen,
	dosisAendern,
	mahlgradAendern,
	versionsseite,
	type Versionsergebnis
} from './rezeptstand';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type Geaendertes = Pick<ReturnType<typeof mitTipps>, 'wahl' | 'packung'>;
type Aendern = (rezept: Geaendertes, rezeptversionId: number) => ReturnType<typeof dosisAendern>;

const ACHT_TAGE = 8 * 24 * STUNDE;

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
		const { stand, ergebnis } = aufIstAktivEintragen({ gesehen, mahlgrad: 25 }, jetzt);
		expect({ ergebnis, nummer: stand.dran?.nummer }).toEqual({ ergebnis: 'umbestellt', nummer: 2 });
		expect(rezeptLesen('H', eingemahlene, 'espresso', jetzt).beste.nummer).toBe(2);
	}
);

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
