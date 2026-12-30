import { createTransport } from '@sentry/node';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { simulierteFellowStarten, type SimulierteFellow } from '../../../simulierte-fellow';
import {
	GERAET,
	imZeitraffer,
	vorspulen,
	zeitStellen
} from '../../../simulierte-fellow/vorbereitung';
import type { Schalter } from '../../../simulierte-fellow/steuerung';
import { umbenennen } from '../bohnenkatalog/vorbereitung';
import { datenbank, datenbankStarten } from '../datenbank';
import { meldungenStarten } from '../reporting';
import { bestellungBeenden, shot, ueberblick } from '../rezeptbuch';
import { nach, neueBeste, offeneBohne, rezeptAn, rezeptLesen } from '../rezeptbuch/vorbereitung';
import {
	antippen,
	nachtragen,
	ohneAufzeichnung,
	ohneUebertragen,
	shotAbbrechen,
	shotBegonnen,
	shotFertig,
	stand
} from './index';

let fellow: SimulierteFellow;

beforeEach(async () => {
	vi.stubEnv('BOHNZO_ORT', undefined);
	vi.stubEnv('FELLOW_EMAIL', 'erfunden@example.invalid');
	vi.stubEnv('FELLOW_PASSWORT', 'erfunden');
	zeitStellen();
	await einziehen();
});

afterEach(async () => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
	meldungenStarten();
	await ausziehen();
});

async function einziehen() {
	await datenbankStarten(':memory:');
	const uhr = () => performance.now();
	fellow = await simulierteFellowStarten({ port: 0, tempo: 'gemessen', uhr });
	vi.stubEnv('FELLOW_HOST', fellow.adresse);
}

async function ausziehen() {
	datenbank().close();
	await fellow.beenden();
}

const FRUEH = nach(24 * STUNDE);
const um = (minuten: number) => new Date(FRUEH.getTime() + minuten * MINUTE);

const ANLEGEN = `POST ${GERAET}/profiles`;
const UMSCHALTEN = `PATCH ${GERAET}/active-profile`;
const AENDERN = new RegExp(`^PATCH ${GERAET}/profiles/`);

type Tipp = Parameters<typeof antippen>[0];

const tippen = (bohneId: number, jetzt: Date, weiteres: Partial<Tipp> = {}) =>
	antippen({ kuerzel: 'G', getraenk: 'milchgetraenk', bohneId, jetzt, ...weiteres });
const getippt = (...eingabe: Parameters<typeof tippen>) => imZeitraffer(tippen(...eingabe));

const schalten = (schalter: Schalter, an = true) => fellow.steuern({ schalter, an });
const stoeren = (gemeinte: string | RegExp) =>
	fellow.stoeren(({ methode, pfad }) => {
		const anfrage = `${methode} ${pfad}`;
		const trifft = typeof gemeinte === 'string' ? anfrage === gemeinte : gemeinte.test(anfrage);
		return trifft ? { wirkt: false, antwort: { status: 503 } } : undefined;
	});
const nichtMehrStoeren = () => fellow.stoeren(() => undefined);

function giangsBohne() {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { getraenk: 'milchgetraenk' });
	giang.stellen(20);
	giang.shot(30);
	for (const { bestellungen } of ueberblick(FRUEH)) {
		for (const { id } of bestellungen) bestellungBeenden({ bestellungId: id, jetzt: FRUEH });
	}
	const besteId = () => rezeptLesen('G', bohneId, 'milchgetraenk').beste.id;
	const neue = (dosis: number) => {
		const { beste } = rezeptLesen('G', bohneId, 'milchgetraenk');
		return neueBeste(beste.id, { ...beste, dosis, abstand: 1.5 });
	};
	return { bohneId, besteId, neue };
}

async function mitAelterer(jetzt = um(0)) {
	const bohne = giangsBohne();
	const aeltere = bohne.besteId();
	expect(await getippt(bohne.bohneId, jetzt)).toMatchObject({ ergebnis: 'aktiv' });
	return { ...bohne, aeltere, neuere: bohne.neue(17) };
}

const dranId = (jetzt: Date) => stand(jetzt).dran?.id ?? 0;

const weiterMit = (rezeptversionId: number, jetzt: Date, bestellungId = dranId(jetzt)) =>
	ohneUebertragen({ bestellungId, rezeptversionId, jetzt });

function tropfen(shotId: string, jetzt: Date) {
	return shotBegonnen({ shotId, tropfenVor: 2000, jetzt });
}

function wiegen(shotId: string, jetzt: Date) {
	const antwort = tropfen(shotId, jetzt);
	if (antwort.ergebnis !== 'laeuft') throw new Error(`Es kam ${antwort.ergebnis}`);
	const { bestellungId, rezeptversionId, packungId, mahlgrad, dosis } = antwort.angaben;
	const zuordnung = { bestellungId, rezeptversionId, packungId, mahlgrad, dosis };
	const messung = { ertrag: 32.4, laufzeit: 27.9, werteVon: 'waage', kurve: null } as const;
	return imZeitraffer(shotFertig({ ...zuordnung, ...messung, shotId, tropfenVor: 32e3, jetzt }));
}

const gefragtWirdNach = (jetzt: Date) =>
	stand(jetzt).personen.flatMap(({ nachzutragende }) =>
		nachzutragende.map(({ bestellungId }) => bestellungId)
	);

const aelteresRezept = (rezeptversionId: number) => ({
	art: 'rezept',
	profil: 'G Milchgetraenk',
	rezeptversionId,
	nummer: 2
});

test('ohne Übertragen zählt der Shot für die Rezeptversion, die sicher im Profil liegt', async () => {
	const { bohneId, aeltere } = await mitAelterer();
	fellow.amDisplayWechseln('fremd-1');
	await vorspulen(4000);
	tropfen('abgebrochen', um(1));
	await vorspulen(1000);
	shotAbbrechen({ shotId: 'abgebrochen', jetzt: um(1) });

	schalten('nicht-erreichbar');
	const weitergehen = async (jetzt: Date) => {
		const { ergebnis, stand: gescheiterter } = await getippt(bohneId, jetzt);
		expect(ergebnis).toBe('nicht-erreichbar');
		expect(gescheiterter.dran).toMatchObject({
			uebertragung: 'nicht-erreichbar',
			dosis: 17,
			mahlgrad: { art: 'eingetragen', wert: 21.5 },
			aufDerMaschine: aelteresRezept(aeltere)
		});
		const bisher = fellow.anfragen.length;
		const weiter = weiterMit(aeltere, jetzt);
		expect(weiter).toMatchObject({
			ergebnis: 'weiter',
			stand: {
				dran: {
					id: gescheiterter.dran?.id,
					uebertragung: 'ohne-uebertragen',
					dosis: 18,
					mahlgrad: { art: 'eingetragen', wert: 20 }
				}
			}
		});
		expect(weiterMit(aeltere, jetzt)).toEqual(weiter);
		expect(fellow.anfragen).toHaveLength(bisher);
		return dranId(jetzt);
	};

	const zumNachtragen = { bestellungId: await weitergehen(um(2)), shotId: 'von-hand' };
	const werte = { ertrag: 36.5, sekundenDisplay: 28, jetzt: um(3) };
	const nachgetragen = await imZeitraffer(nachtragen({ ...zumNachtragen, ...werte }));
	expect(nachgetragen).toMatchObject({ ergebnis: 'gespeichert' });
	expect(shot('von-hand')).toMatchObject({ rezeptversionId: aeltere, dosis: 18, mahlgrad: 20 });

	await weitergehen(um(10));
	expect(await wiegen('gewogen', um(11))).toMatchObject({ ergebnis: 'gespeichert' });
	expect(shot('gewogen')).toMatchObject({ rezeptversionId: aeltere, dosis: 18, mahlgrad: 20 });

	const vergessene = await weitergehen(um(20));
	expect(gefragtWirdNach(um(49))).toEqual([]);
	expect(gefragtWirdNach(um(50))).toEqual([vergessene]);
}, 20_000);

test('liegt das Rezept nicht sicher im Profil, geht nur Kaffee ohne Aufzeichnung', async () => {
	const NICHTS_SICHERES = { art: 'nichts-sicheres' };
	const lagen: Record<string, () => Promise<{ bohneId: number; aufDerMaschine: object }>> = {
		'ohne Profil': async () => {
			schalten('nicht-erreichbar');
			return { ...giangsBohne(), aufDerMaschine: NICHTS_SICHERES };
		},
		'nie bestätigt': async () => {
			schalten('synced-bleibt-false');
			return { ...giangsBohne(), aufDerMaschine: NICHTS_SICHERES };
		},
		'andere Bohne': async () => {
			const { bohneId } = await mitAelterer();
			umbenennen(bohneId, 'Kiruna');
			schalten('nicht-erreichbar');
			const aufDerMaschine = { art: 'andere-bohne', profil: 'G Milchgetraenk', bohne: 'Kiruna' };
			return { ...giangsBohne(), aufDerMaschine };
		},
		'Profil verschwunden': async () => {
			const { bohneId } = await mitAelterer();
			const { activeProfileId } = datenbank()
				.prepare('SELECT fellow_id AS activeProfileId FROM fellow_profil')
				.get() as { activeProfileId: string };
			fellow.steuern({ ereignis: 'fellow-app-loeschen', profilId: activeProfileId });
			stoeren(ANLEGEN);
			return { bohneId, aufDerMaschine: NICHTS_SICHERES };
		},
		'Login ungültig nach unbestätigtem Schreiben': async () => {
			const { bohneId, aeltere } = await mitAelterer();
			schalten('synced-bleibt-false');
			const { stand: unbestaetigter } = await getippt(bohneId, um(1));
			expect(unbestaetigter.dran?.aufDerMaschine).toEqual(aelteresRezept(aeltere));
			schalten('login-ungueltig');
			return { bohneId, aufDerMaschine: NICHTS_SICHERES };
		}
	};
	for (const [lage, herstellen] of Object.entries(lagen)) {
		const { bohneId, aufDerMaschine } = await herstellen();
		const { stand: gescheiterter } = await getippt(bohneId, um(2));
		const { dran } = gescheiterter;
		expect(dran?.aufDerMaschine, lage).toEqual(aufDerMaschine);
		for (const { id } of rezeptversionen()) {
			const versuch = weiterMit(id, um(2));
			expect(versuch, lage).toEqual({ ergebnis: 'ueberholt', stand: gescheiterter });
		}
		expect(tropfen(lage, um(3)), lage).toEqual({ ergebnis: 'ohne-bestellung' });
		const waehrenddessen = ohneAufzeichnung({ bestellungId: dran?.id ?? 0, jetzt: um(3) });
		expect(waehrenddessen).toMatchObject({
			ergebnis: 'shot-laeuft',
			stand: { dran: { id: dran?.id } }
		});
		shotAbbrechen({ shotId: lage, jetzt: um(3) });

		const beendet = ohneAufzeichnung({ bestellungId: dran?.id ?? 0, jetzt: um(4) });
		expect(beendet, lage).toMatchObject({ ergebnis: 'beendet', stand: { dran: null } });
		expect(gefragtWirdNach(um(40)), lage).toEqual([]);
		await ausziehen();
		await einziehen();
	}

	await mitAelterer();
	const aktiver = stand(um(1));
	expect(ohneAufzeichnung({ bestellungId: dranId(um(1)), jetzt: um(1) })).toEqual({
		ergebnis: 'ueberholt',
		stand: aktiver
	});
}, 30_000);

const rezeptversionen = () =>
	datenbank().prepare('SELECT id FROM rezeptversion').all() as { id: number }[];

test('nach ungültigem Login wird Fellow bis zum nächsten Tipp nichts gefragt, sonst beim ersten Tropfen', async () => {
	const { bohneId, aeltere } = await mitAelterer();
	schalten('login-ungueltig');
	expect(await getippt(bohneId, um(1))).toMatchObject({ ergebnis: 'login-ungueltig' });
	const bisher = fellow.anfragen.length;
	expect(weiterMit(aeltere, um(1))).toMatchObject({ ergebnis: 'weiter' });
	expect(await wiegen('ohne-login', um(2))).toMatchObject({ ergebnis: 'gespeichert' });
	await vorspulen(20_000);
	expect(fellow.anfragen).toHaveLength(bisher);
	expect(shot('ohne-login')).toMatchObject({ rezeptversionId: aeltere });

	schalten('login-ungueltig', false);
	schalten('nicht-erreichbar');
	expect(await getippt(bohneId, um(10))).toMatchObject({ ergebnis: 'nicht-erreichbar' });
	expect(weiterMit(aeltere, um(10))).toMatchObject({ ergebnis: 'weiter' });
	schalten('nicht-erreichbar', false);
	fellow.amDisplayWechseln('fremd-2');
	await vorspulen(4000);
	const ende = await wiegen('fremd', um(11));
	expect(ende).toMatchObject({ ergebnis: 'fremd', grund: 'anderes-profil', name: 'Ohne alles' });
	expect(shot('fremd')).toBeNull();
}, 20_000);

test('solange noch ein Versuch läuft, geht nichts ohne Übertragen, und danach gilt, was gelang', async () => {
	const { bohneId, aeltere, neuere: eigene, neue } = await mitAelterer();
	neue(16);
	const abgewiesen = (jetzt: Date, bestellungId = dranId(jetzt)) => {
		const vorher = stand(jetzt);
		const versuch = weiterMit(aeltere, jetzt, bestellungId);
		expect(versuch).toEqual({ ergebnis: 'ueberholt', stand: vorher });
		return vorher.dran;
	};
	let ersteAnfrageKommtNoch = true;
	fellow.stoeren(() => {
		if (!ersteAnfrageKommtNoch) return undefined;
		ersteAnfrageKommtNoch = false;
		return { wirkt: false, antwort: 'haengen' };
	});
	const erster = tippen(bohneId, um(1), { rezeptversionId: eigene });
	await vorspulen(5000);
	expect(abgewiesen(um(1))?.uebertragung).toBe('uebertraegt');
	const nochmal = tippen(bohneId, um(1), { rezeptversionId: eigene });
	expect(await imZeitraffer(erster)).toMatchObject({ ergebnis: 'nicht-erreichbar' });
	expect(abgewiesen(um(1))?.uebertragung).toBe('uebertraegt');
	expect(await imZeitraffer(nochmal)).toMatchObject({ ergebnis: 'aktiv' });
	expect(abgewiesen(um(1))).toMatchObject({
		uebertragung: 'aktiv',
		rezeptversionId: eigene,
		dosis: 17
	});

	schalten('nicht-erreichbar');
	expect(await getippt(bohneId, um(2))).toMatchObject({ ergebnis: 'nicht-erreichbar' });
	const giangs = dranId(um(2));
	const helenas = await getippt(bohneId, um(3), { kuerzel: 'H', uebernehmen: giangs });
	expect(helenas).toMatchObject({ ergebnis: 'nicht-erreichbar' });
	expect(abgewiesen(um(3), giangs)).toMatchObject({ kuerzel: 'H' });
}, 20_000);

test('sicher liegt eine Rezeptversion im Profil, sobald Fellow sie als synced zeigt', async () => {
	const { bohneId, aeltere, neuere, neue } = await mitAelterer(um(0.5));
	const liegende = () => stand(um(1)).dran?.aufDerMaschine;
	const eigenesProfil = datenbank().prepare('SELECT fellow_id FROM fellow_profil').pluck();
	const waehlen = async (profilId: string) => {
		fellow.amDisplayWechseln(profilId);
		await vorspulen(4000);
	};

	await waehlen('werk-3');
	stoeren(UMSCHALTEN);
	expect(await getippt(bohneId, um(1))).toMatchObject({ ergebnis: 'nicht-erreichbar' });
	expect(liegende()).toEqual({ ...aelteresRezept(neuere), nummer: 3 });
	expect(neuere).not.toBe(aeltere);
	expect(weiterMit(neuere, um(1))).toMatchObject({ ergebnis: 'weiter' });
	expect(gefragtWirdNach(um(40))).toEqual([dranId(um(1))]);
	nichtMehrStoeren();
	await waehlen(String(eigenesProfil.get()));

	neue(16.5);
	schalten('synced-bleibt-false');
	const ohneWaehrendUnsynchron = async (jetzt: Date) => {
		expect(await getippt(bohneId, jetzt)).toMatchObject({ ergebnis: 'nicht-erreichbar' });
		expect(stand(jetzt).dran?.aufDerMaschine).toMatchObject({ rezeptversionId: neuere });
		expect(weiterMit(neuere, jetzt)).toMatchObject({ ergebnis: 'weiter' });
	};
	await ohneWaehrendUnsynchron(um(2));
	expect(await wiegen('weiter-alt', um(3))).toMatchObject({ ergebnis: 'gespeichert' });
	expect(shot('weiter-alt')).toMatchObject({ rezeptversionId: neuere });

	await ohneWaehrendUnsynchron(um(4));
	schalten('synced-bleibt-false', false);
	const ende = await wiegen('nachgeholt', um(5));
	expect(ende).toMatchObject({ ergebnis: 'fremd', grund: 'andere-version' });
	expect(shot('nachgeholt')).toBeNull();
}, 20_000);

test('sobald ein Shot läuft, schreibt kein Übertragen mehr, auch keine Wiederholung', async () => {
	const { bohneId } = await mitAelterer();
	const geschrieben = () => fellow.anfragen.filter(({ methode }) => methode === 'PATCH').length;
	const vorher = geschrieben();
	stoeren(AENDERN);
	const laufender = tippen(bohneId, um(1));
	const wartender = tippen(bohneId, um(1));
	while (geschrieben() === vorher) await vorspulen(100);

	tropfen('mittendrin', um(2));
	nichtMehrStoeren();
	const bisher = fellow.anfragen.length;
	for (const tipp of [laufender, wartender]) {
		expect(await imZeitraffer(tipp)).toMatchObject({
			ergebnis: 'shot-laeuft',
			stand: { dran: { kuerzel: 'G' } }
		});
	}
	expect(stand(um(2)).dran?.uebertragung).toBe('ungewiss');
	await vorspulen(20_000);
	expect(fellow.anfragen).toHaveLength(bisher);

	shotAbbrechen({ shotId: 'mittendrin', jetzt: um(3) });
	expect(await getippt(bohneId, um(3))).toMatchObject({ ergebnis: 'aktiv' });
}, 20_000);

test('eine Fellow, die nicht antwortet oder den Login ablehnt, geht nicht an Sentry', async () => {
	vi.stubEnv('SENTRY_DSN', 'https://d8f9e1a597f811f841a68d9712a7064f@o1.ingest.de.sentry.io/2');
	const imLog = vi.spyOn(console, 'error').mockImplementation(() => {});
	const umschlaege: string[] = [];
	meldungenStarten((optionen) =>
		createTransport(optionen, async ({ body }) => {
			umschlaege.push(String(body));
			return { statusCode: 200 };
		})
	);
	const { bohneId, aeltere } = await mitAelterer();
	for (const [index, schalter] of (['nicht-erreichbar', 'login-ungueltig'] as const).entries()) {
		const jetzt = um(10 * (index + 1));
		schalten(schalter);
		expect(await getippt(bohneId, jetzt)).toMatchObject({ ergebnis: schalter });
		expect(weiterMit(aeltere, jetzt)).toMatchObject({ ergebnis: 'weiter' });
		const ende = await wiegen(schalter, new Date(jetzt.getTime() + MINUTE));
		expect(ende).toMatchObject({ ergebnis: 'gespeichert' });
		schalten(schalter, false);
	}
	expect(umschlaege).toEqual([]);
	expect(imLog).not.toHaveBeenCalled();

	fellow.stoeren(() => ({ wirkt: false, antwort: { status: 200, inhalt: {} } }));
	expect(await getippt(bohneId, um(40))).toMatchObject({ ergebnis: 'nicht-erreichbar' });
	expect(umschlaege).toHaveLength(1);
}, 20_000);
