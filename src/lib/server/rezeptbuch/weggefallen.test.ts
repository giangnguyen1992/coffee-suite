import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import { umgestelltStarten, vierGetraenkeAnlegen } from '../datenbank/vorbereitung';
import { getrunkenes } from '../geschmack';
import { mitNachfragen, nachfrage } from '../nachfrage';
import { stand } from '../theke';
import { zeugnisstand } from '../zeugnisstand';
import {
	besteWaehlen,
	bestellen,
	dosisAendern,
	duell,
	figurWaehlen,
	mahlgradEintragen,
	mitrueckenVorschlagen,
	naechsteVersion,
	rezept,
	rezeptversionen,
	shot,
	shotAendern,
	shotAufAnsage,
	shotEintragen,
	verlauf
} from './index';
import { MINUTE, STUNDE, VON_HAND } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type Fuellung = Parameters<typeof umgestelltStarten>[1];

const JETZT = new Date('2026-12-27T08:00:00.000Z');
const GIANGS = { kuerzel: 'G', bohneId: 1, getraenk: 'milchgetraenk' } as const;
const umgestellt = (fuellen: Fuellung) => umgestelltStarten(JETZT, fuellen);
const vor = (stunden: number) => new Date(JETZT.getTime() - stunden * STUNDE);

test('übernommen wird, was die Person zuletzt gezogen hat, mit allem, was dafür gilt', async () => {
	await umgestellt(vierGetraenkeAnlegen);
	expect(rezept(GIANGS, JETZT)).toMatchObject({
		beste: { id: 22, dosis: 18.5, mahlgrad: 19, ueblicheLaufzeit: { laufzeit: 13, ertrag: 36 } },
		vergleichsShot: { id: 'ca-2' }
	});
	const versionenVon = (kuerzel: string, bohneId: number) =>
		(['milchgetraenk', 'flat-white', 'cappuccino', 'latte'] as const).map((getraenk) =>
			rezeptversionen({ kuerzel, bohneId, getraenk }).map(({ id }) => id)
		);
	expect(versionenVon('G', 1)).toEqual([[22, 21], [12, 11], [], [31]]);
	expect(versionenVon('H', 1)).toEqual([[61], [], [52, 51], []]);
	expect(versionenVon('G', 2)).toEqual([[81], [], [], [91]]);
	expect(naechsteVersion({ kuerzel: 'H', bohneId: 1, getraenk: 'espresso' }, JETZT)).toMatchObject({
		grund: 'beste',
		rezeptversion: { id: 71 }
	});
});

const NICHTS = {
	duelle: [],
	regler: [],
	hinweis: null,
	tipp: null,
	entdecker: null,
	dran: 'beste'
};
const ANSTEHENDES: Record<string, [Fuellung, Partial<Record<keyof typeof NICHTS, unknown>>]> = {
	'ein offenes Duell': [
		({ version, shot, eintragen }) => {
			version(12, { temperatur: 91 });
			shot('neu', 12, 10);
			const passt = { zaehlt_grund: 'vergleich-passt', vergleichs_shot_id: 'alt' };
			eintragen('duell', { id: 1, shot_id: 'neu', ...passt });
		},
		{ duelle: ['neu'] }
	],
	'die Frage nach den Reglern': [({ shot }) => shot('neu', 11, 10), { regler: ['neu'] }],
	'ein auffälliger Shot': [
		({ shot, eintragen }) => {
			eintragen('uebliche_laufzeit', { shot_id: 'alt' });
			shot('neu', 11, 10, { laufzeit: 20 });
		},
		{ hinweis: 'neu' }
	],
	'ein verunglückter Shot': [
		({ shot }) => shot('neu', 11, 10, { verunglueckt: 1 }),
		{ hinweis: 'neu' }
	],
	'ein Tipp von Claude': [
		({ version }) =>
			version(12, { temperatur: 91, herkunft: 'tipp-claude', begruendung: 'Kühler' }),
		{ tipp: 12 }
	],
	'ein Vorschlag im Entdecker-Modus': [
		({ version }) => version(12, { temperatur: 91, herkunft: 'entdecker-claude' }),
		{ entdecker: 12 }
	],
	'eine von Hand geänderte Version': [
		({ version, vor }) => version(12, { dosis: 17, herkunft: 'von-hand', angelegt_am: vor(9) }),
		{ dran: 'von-hand' }
	]
};

test.each(Object.entries(ANSTEHENDES))(
	'%s steht am übernommenen Rezept an, am weggefallenen nicht mehr',
	async (_, [anlegen, erwartetes]) => {
		const lesen = async (latteVor: number) => {
			await umgestellt((alter) => {
				alter.bohne(1);
				alter.rezept({ id: 1, kuerzel: 'G', getraenk: 'flat-white' });
				alter.rezept({ id: 2, kuerzel: 'G', getraenk: 'latte' });
				alter.shot('alt', 11, 60);
				alter.shot('latte', 21, latteVor, { staerke: 0, geschmack: 0 });
				anlegen(alter);
				alter.bestellung(1, 11, 0.6, 'shot');
			});
			const [giang] = mitNachfragen(stand(JETZT), JETZT).personen;
			const { tipp, entdecker } = rezept(GIANGS, JETZT) ?? {};
			expect(giang?.letztesGetraenk).toBe('milchgetraenk');
			return {
				duelle: giang?.duelle.map(({ shotId }) => shotId),
				regler: giang?.reglerfragen.map(({ shotId }) => shotId),
				hinweis: giang?.nachfragen.hinweis?.shotId ?? null,
				tipp: tipp?.art === 'tipp' && tipp.von === 'claude' ? tipp.rezeptversionId : null,
				entdecker: entdecker?.rezeptversionId ?? null,
				dran: naechsteVersion(GIANGS, JETZT)?.grund
			};
		};
		expect(await lesen(70)).toMatchObject(erwartetes);
		expect(await lesen(1)).toEqual(NICHTS);
		for (const { id } of verlauf()) {
			if (id === 'latte') continue;
			expect(nachfrage({ kuerzel: 'G', shotId: id }, JETZT)).toBeNull();
			expect(duell(id, JETZT)?.zustand ?? 'verfallen').toBe('verfallen');
		}
	}
);

test('alte Shots behalten ihren Namen, neue heißen Milchgetränk, und beide zählen beim Suchen und Nachtragen', async () => {
	const verunglueckter = `claude-G-1-flat-white-${vor(30).getTime() / MINUTE}`;
	await umgestellt((alter) => {
		vierGetraenkeAnlegen(alter);
		alter.shot(verunglueckter, 12, 30, { verunglueckt: 1 });
	});
	const nachtragen = (zeitpunkt: Date) =>
		shotAufAnsage({ nachtrag: { ...GIANGS, zeitpunkt }, jetzt: JETZT });
	expect(nachtragen(vor(30))).toMatchObject({
		ergebnis: 'schon-eingetragen',
		shotId: verunglueckter
	});
	expect(nachtragen(new Date(vor(200).getTime() + MINUTE))).toMatchObject({
		ergebnis: 'schon-eingetragen',
		shotId: 'fw-1'
	});
	expect(nachtragen(vor(1)).ergebnis).toBe('gespeichert');

	const namen = (filter: Parameters<typeof verlauf>[0]) =>
		verlauf({ kuerzel: 'G', ...filter }).map(({ id, gezogenAls }) =>
			id.startsWith('claude') ? gezogenAls : `${id} ${gezogenAls}`
		);
	const milch = [
		'milchgetraenk',
		'ca-3 cappuccino',
		'flat-white',
		'fw-2 flat-white',
		'ca-2 cappuccino',
		'ca-1 cappuccino',
		'fw-1 flat-white'
	];
	expect(namen({ getraenk: 'milchgetraenk' })).toEqual(milch);
	expect(namen({ getraenk: 'espresso' })).toEqual(['es-1 espresso']);
	expect(namen({})).toHaveLength(milch.length + 1);
});

test('an einem weggefallenen Rezept wird jede Änderung gespeichert und löst nichts aus', async () => {
	await umgestellt(({ bohne, rezept, version, shot, eintragen }) => {
		bohne(1);
		rezept({ id: 1, kuerzel: 'G', getraenk: 'flat-white' });
		rezept({ id: 2, kuerzel: 'G', getraenk: 'latte' });
		version(12, { herkunft: 'von-hand', temperatur: 91 });
		shot('alt', 11, 60);
		eintragen('uebliche_laufzeit', { shot_id: 'alt' });
		shot('pech', 12, 10, { laufzeit: 6, verunglueckt: 1 });
		shot('latte', 21, 5, { ertrag: null, laufzeit: null });
		eintragen('mahlgrad_vorschlag', { herkunft: 'claude', striche: 1 });
	});
	const ausgeloestes = () =>
		['beste_wechsel', 'uebliche_laufzeit', 'mahlgrad_vorschlag', 'duell', 'packung'].map(
			(tabelle) => datenbank().prepare(`SELECT * FROM ${tabelle}`).all()
		);
	const vorher = ausgeloestes();
	const ohneFolgen = {
		beste: null,
		alsNaechstes: null,
		ueblicheLaufzeit: null,
		eingemahlen: null,
		vorschlagOffen: null,
		duellEntschieden: null
	};
	for (const verunglueckt of [false, true, false]) {
		const aenderung = shotAendern({ id: 'pech', verunglueckt, ertrag: 40, jetzt: JETZT });
		expect(aenderung).toMatchObject(ohneFolgen);
		expect(shot('pech')).toMatchObject({ verunglueckt, ertrag: 40, gezogenAls: 'flat-white' });
	}
	const nachgereichter = { ...VON_HAND, rezeptversionId: 12, packungId: 1, bestellungId: null };
	const messwerte = { mahlgrad: 20, ertrag: 36, laufzeit: 6, zeitpunkt: vor(1), jetzt: JETZT };
	expect(shotEintragen({ ...nachgereichter, id: 'spaet', ...messwerte }).ergebnis).toBe(
		'gespeichert'
	);
	expect(shot('spaet')).toMatchObject({ gezogenAls: 'flat-white', nurVerlauf: false });
	expect(duell('spaet', JETZT)).toBeNull();
	expect(ausgeloestes()).toEqual(vorher);
});

test('ein weggefallenes Rezept ist kein Ziel mehr und zählt nicht mit, wo alle Rezepte der Bohne gemeint sind', async () => {
	await umgestellt(({ bohne, rezept, version, shot, eintragen }) => {
		bohne(1);
		rezept({ id: 1, kuerzel: 'G', getraenk: 'flat-white' });
		rezept({ id: 2, kuerzel: 'G', getraenk: 'latte' });
		version(12, { mahlgrad_abstand: 80 });
		eintragen('beste_wechsel', { id: 3, rezeptversion_id: 12 });
		shot('alt', 11, 9);
		shot('latte', 21, 8);
	});
	const jetzt = JETZT;
	const eintrag = { packungId: 1, vorschlagId: null, kuerzel: 'G', mahlgrad: 19, jetzt };
	expect(() => bestellen({ ...GIANGS, rezeptversionId: 11, jetzt })).toThrow('anderen Rezept');
	expect(besteWaehlen({ rezeptversionId: 11, jetzt })).toBe('ueberholt');
	expect(dosisAendern({ rezeptversionId: 11, dosis: 17, jetzt })).toEqual({
		ergebnis: 'ueberholt'
	});
	expect(mahlgradEintragen({ ...eintrag, rezeptversionId: 11, quelle: 'app' })).toEqual({
		ergebnis: 'ueberholt'
	});
	expect(mitrueckenVorschlagen({ bohneId: 1, striche: 2, begruendung: 'Älter', jetzt })).toEqual({
		ergebnis: 'gespeichert',
		betroffene: [{ kuerzel: 'G', getraenk: 'milchgetraenk', von: 20, auf: 22 }]
	});
});

test('Zeugnis und Geschmack zählen alle Milch-Shots zusammen und nennen das beste Milchgetränk', async () => {
	await umgestellt(({ bohne, rezept, shot }) => {
		bohne(1);
		for (const [stelle, getraenk] of ['flat-white', 'latte', 'espresso'].entries()) {
			rezept({ id: stelle + 1, kuerzel: 'G', getraenk });
			const anzahl = getraenk === 'espresso' ? 3 : 2;
			for (let i = 0; i < anzahl; i++) shot(`${getraenk}-${i}`, stelle * 10 + 11, 90 - 10 * i);
		}
	});
	figurWaehlen('G', 'bohne');
	expect(getrunkenes({ kuerzel: 'G', bohneId: 1 })).toMatchObject({
		shots: 7,
		getraenk: 'milchgetraenk',
		beste: { id: 21 }
	});
	expect(zeugnisstand(1, JETZT)?.personen[0]?.erinnerung).toMatchObject({
		shots: 7,
		bestes: { getraenk: 'milchgetraenk' }
	});
});
