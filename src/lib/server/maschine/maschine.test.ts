import { createTransport } from '@sentry/node';
import { createServer } from 'node:http';
import { Socket, type AddressInfo } from 'node:net';
import { inspect } from 'node:util';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import {
	simulierteFellowStarten,
	type Angekommen,
	type SimulierteFellow,
	type Stoerung
} from '../../../simulierte-fellow';
import {
	ansprechen,
	GERAET,
	imZeitraffer,
	vorspulen,
	zeitStellen
} from '../../../simulierte-fellow/vorbereitung';
import { datenbank, datenbankStarten } from '../datenbank';
import { meldungenStarten } from '../meldung';
import type { Druckverlauf, Getraenk } from '../rezeptbuch';
import {
	erstesRezept,
	JETZT,
	neueBeste,
	offeneBohne,
	rezeptLesen,
	type Werte
} from '../rezeptbuch/vorbereitung';
import { aktivesProfil, aufspielen } from './index';

let fellow: SimulierteFellow;
let app: Awaited<ReturnType<typeof ansprechen>>;
let uhr: number;
let schritt: number;

async function fellowStarten(
	tempo: 'sofort' | 'gemessen' = 'sofort',
	uhrLesen = () => (uhr += schritt)
) {
	uhr = JETZT.getTime();
	schritt = 0;
	fellow = await simulierteFellowStarten({ port: 0, tempo, uhr: uhrLesen });
	app = await ansprechen(fellow.adresse);
	vi.stubEnv('FELLOW_HOST', fellow.adresse);
}

beforeEach(async () => {
	await datenbankStarten(':memory:');
	vi.stubEnv('BOHNZO_ORT', undefined);
	vi.stubEnv('FELLOW_EMAIL', 'erfunden@example.invalid');
	vi.stubEnv('FELLOW_PASSWORT', 'erfunden');
	await fellowStarten();
});

afterEach(async () => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
	meldungenStarten();
	datenbank().close();
	await fellow.beenden();
});

const ALLES: Werte = {
	dosis: 17.5,
	verhaeltnis: 2.3,
	temperatur: 91.5,
	druckverlauf: {
		vorbruehen: { dauer: 8, druck: 2, durchfluss: 3.5 },
		stufen: [
			{ druck: 6, dauer: 10 },
			{ druck: 8.5, dauer: 12 }
		],
		abfall: { dauer: 4, druck: 5 }
	}
};
const SCHLICHT: Druckverlauf = {
	vorbruehen: null,
	stufen: [{ druck: 8, dauer: 27 }],
	abfall: null
};

function getippt(kuerzel = 'G', getraenk: Getraenk = 'flat-white', bohne = 'Nordlicht') {
	const { bohneId } = offeneBohne();
	erstesRezept(kuerzel, bohneId, getraenk);
	return eingabe(bohneId, kuerzel, getraenk, bohne);
}

function eingabe(bohneId: number, kuerzel: string, getraenk: Getraenk, bohne: string) {
	const { beste } = rezeptLesen(kuerzel, bohneId, getraenk);
	const naechste = (werte: Werte) => {
		neueBeste(beste.id, { ...werte, abstand: 0 });
		return eingabe(bohneId, kuerzel, getraenk, bohne);
	};
	const laeuftShot = () => false;
	return { kuerzel, getraenk, bohne, rezeptversion: beste, jetzt: JETZT, laeuftShot, naechste };
}

const NICHT_ERREICHBAR = { ergebnis: 'nicht-erreichbar' };
const LOGIN_UNGUELTIG = { ergebnis: 'login-ungueltig' };
const G_AKTIV = { ergebnis: 'aktiv', name: 'G Flat White' };
const H_AKTIV = { ergebnis: 'aktiv', name: 'H Flat White' };

const ANMELDEN = 'POST /v1/auth/login';
const LESEN = `GET ${GERAET}/profiles`;
const ANLEGEN = `POST ${GERAET}/profiles`;
const UMSCHALTEN = `PATCH ${GERAET}/active-profile`;
const ERNEUERN = 'POST /v2/auth/refresh-token';

const alsText = ({ methode, pfad }: Angekommen) => `${methode} ${pfad}`;
const stoeren = (anfrage: string, stoerung: Stoerung) =>
	fellow.stoeren((angekommen) => (alsText(angekommen) === anfrage ? stoerung : undefined));
const nichtMehrStoeren = () => fellow.stoeren(() => undefined);

const unsynchronHalten = (an: boolean) => fellow.steuern({ schalter: 'synced-bleibt-false', an });

async function syncedWeglassen() {
	const inhalt = (await app.profile()).map((profil) => ({ ...profil, synced: undefined }));
	stoeren(LESEN, { wirkt: false, antwort: { status: 200, inhalt } });
}

async function scheitertNachZehnSekunden(lauf: Promise<unknown>) {
	const begonnen = performance.now();
	let dauer = NaN;
	const gemessener = lauf.finally(() => (dauer = performance.now() - begonnen));
	expect(await imZeitraffer(gemessener)).toEqual(NICHT_ERREICHBAR);
	return dauer;
}

async function neueFellow(...einstellungen: Parameters<typeof fellowStarten>) {
	await fellow.beenden();
	await fellowStarten(...einstellungen);
}

const profilAuf = async (id: string) => (await app.profile()).find((profil) => profil.id === id);
const aktives = async () => profilAuf((await app.geraet()).activeProfileId);
const eigene = async () => (await app.profile()).slice(18);

async function anfragenBei(arbeit: () => Promise<unknown>) {
	const bisher = fellow.anfragen.length;
	await arbeit();
	return fellow.anfragen.slice(bisher);
}

async function geschriebenBei(arbeit: () => Promise<unknown>) {
	const anfragen = await anfragenBei(arbeit);
	return anfragen.flatMap(({ methode, pfad }, index) => {
		if (methode === 'GET' || pfad === '/v1/auth/login') return [];
		expect(anfragen[index - 1]).toEqual({ methode: 'GET', pfad: GERAET });
		return [`${methode} ${pfad.replace(GERAET, '')}`];
	});
}

test('ein Fellow-Profil je Person und Getränk trägt alle Werte und wird überschrieben', async () => {
	const erste = getippt('G', 'flat-white', `Süße Ölmühle ${'Ärger-Straße Café'.normalize('NFD')}`);
	expect(await aufspielen(erste)).toEqual({ ergebnis: 'aktiv', name: 'G Flat White' });
	const angelegt = await aktives();
	expect(angelegt).toMatchObject({
		title: 'G Flat White',
		notes: 'Suesse Oelmuehle Aerger-Strasse Cafe, Version 1',
		dose: 18
	});

	const fest = {
		adaptive: false,
		decliningTemp: 'off',
		transition: 'smooth',
		grindSize: 0,
		folder: 'custom'
	};
	const zweite = erste.naechste(ALLES);
	await aufspielen(zweite);
	expect(await eigene()).toHaveLength(1);
	expect(await aktives()).toMatchObject({
		...fest,
		id: angelegt?.id,
		title: 'G Flat White',
		notes: 'Suesse Oelmuehle Aerger-Strasse Cafe, Version 2',
		dose: 17.5,
		ratio: 2.3,
		temperature: 91.5,
		preInfusionEnabled: true,
		preInfusionHoldPressure: 2,
		preInfusionFillFlowRate: 3.5,
		preInfusionDuration: 8,
		infusion: [
			{ pressure: 6, duration: 10 },
			{ pressure: 8.5, duration: 12 }
		],
		rampDownEnabled: true,
		rampDownEndPressure: 5,
		rampDownDuration: 4
	});

	await aufspielen({ ...zweite.naechste({ ...ALLES, druckverlauf: SCHLICHT }), bohne: '咖啡' });
	expect(await aktives()).toMatchObject({
		...fest,
		id: angelegt?.id,
		notes: 'Version 3',
		preInfusionEnabled: false,
		preInfusionHoldPressure: 3,
		preInfusionFillFlowRate: 4.5,
		preInfusionDuration: 5,
		infusion: [{ pressure: 8, duration: 27 }],
		rampDownEnabled: false,
		rampDownEndPressure: null,
		rampDownDuration: null
	});

	const weitere = [
		['H', 'flat-white', 'H Flat White'],
		['G', 'cappuccino', 'G Cappuccino'],
		['G', 'latte', 'G Latte'],
		['G', 'espresso', 'G Espresso']
	] as const;
	for (const [kuerzel, getraenk, name] of weitere) {
		expect(await aufspielen(getippt(kuerzel, getraenk))).toEqual({ ergebnis: 'aktiv', name });
	}
	const alle = ['G Flat White', ...weitere.map(([, , name]) => name)];
	expect((await eigene()).map(({ title }) => title)).toEqual(alle);

	await neueFellow();
	expect(await aufspielen(erste)).toEqual({ ergebnis: 'aktiv', name: 'G Flat White' });
	await aufspielen(erste);
	expect((await eigene()).map(({ title }) => title)).toEqual(['G Flat White']);
});

test('geschrieben und umgeschaltet wird nur, was abweicht, mit einer höheren Version', async () => {
	const erste = getippt();
	const umschalten = 'PATCH /active-profile';
	const vorDerUhr = JETZT.getTime() / 1000 + 5000;
	await app.anlegen({ settingsVersion: vorDerUhr });

	expect(await geschriebenBei(() => aufspielen(erste))).toEqual(['POST /profiles', umschalten]);
	const eigenes = (await app.geraet()).activeProfileId;
	const aendern = `PATCH /profiles/${eigenes}`;
	expect(await geschriebenBei(() => aufspielen(erste))).toEqual([]);

	fellow.amDisplayWechseln('werk-3');
	expect(await geschriebenBei(() => aufspielen(erste))).toEqual([umschalten]);
	expect(await app.geraet()).toEqual(
		expect.objectContaining({ activeProfileId: eigenes, settingsVersion: vorDerUhr + 3 })
	);

	const zweite = erste.naechste(ALLES);
	expect(await geschriebenBei(() => aufspielen(zweite))).toEqual([aendern]);

	const { settingsVersion } = await app.geraet();
	await app.senden('PATCH', `${GERAET}/profiles/${eigenes}`, {
		infusion: [{ pressure: 6, duration: 10 }],
		settingsVersion: settingsVersion + 1
	});
	expect(await geschriebenBei(() => aufspielen(zweite))).toEqual([aendern]);
	expect(await aktives()).toMatchObject({ infusion: [{ pressure: 6 }, { pressure: 8.5 }] });

	await aufspielen(erste);
	const gleicheBohne = getippt();
	expect(gleicheBohne.rezeptversion.id).not.toBe(erste.rezeptversion.id);
	expect(await geschriebenBei(() => aufspielen(gleicheBohne))).toEqual([]);
	expect(await aktivesProfil()).toMatchObject({ rezeptversionId: gleicheBohne.rezeptversion.id });
});

test('Erfolg meldet der Aufruf erst, wenn Fellow das Profil als synced und aktiv zeigt', async () => {
	await neueFellow('gemessen');
	const geschrieben = () => fellow.anfragen.filter(({ methode }) => methode !== 'GET').slice(2);
	const gelesen = () => fellow.anfragen.filter(({ methode }) => methode === 'GET').length;
	const zweiMalNachgefragt = async () => {
		const bisher = gelesen();
		await vi.waitFor(() => expect(gelesen()).toBeGreaterThanOrEqual(bisher + 5), 3000);
	};
	let ergebnis: unknown = null;
	const beginnen = (eingabe: Parameters<typeof aufspielen>[0]) => {
		ergebnis = null;
		return aufspielen(eingabe).then((fertig) => (ergebnis = fertig));
	};
	const aktiv = { ergebnis: 'aktiv', name: 'G Flat White' };

	const erste = getippt();
	const lauf = beginnen(erste);
	await vi.waitFor(() => expect(geschrieben()).toHaveLength(1));
	uhr += 999;
	await zweiMalNachgefragt();
	expect(geschrieben()).toHaveLength(1);
	uhr += 1;
	await vi.waitFor(() => expect(geschrieben()).toHaveLength(2), 3000);
	uhr += 1999;
	await zweiMalNachgefragt();
	expect(ergebnis).toBeNull();
	expect(await aktivesProfil()).toEqual({ ergebnis: 'fremdes', name: 'Werksprofil 1' });
	uhr += 1;
	expect(await lauf).toEqual(aktiv);

	const zweite = erste.naechste(ALLES);
	const zweiterLauf = beginnen(zweite);
	await vi.waitFor(async () => expect(await aktives()).toMatchObject({ dose: 17.5 }));
	uhr += 999;
	await zweiMalNachgefragt();
	expect(ergebnis).toBeNull();
	expect(await aktivesProfil()).toMatchObject({ rezeptversionId: erste.rezeptversion.id });
	uhr += 1;
	expect(await zweiterLauf).toEqual(aktiv);
	expect(await aktivesProfil()).toMatchObject({ rezeptversionId: zweite.rezeptversion.id });
}, 20_000);

test('fremde, Werks- und Drops-Profile bleiben, wie sie sind', async () => {
	const vorher = await app.profile();
	expect(vorher.filter(({ title }) => title === 'G Flat White')).toHaveLength(1);
	const erste = getippt();
	await aufspielen(erste);
	await aufspielen(erste.naechste(ALLES));
	fellow.amDisplayWechseln('fremd-1');
	await aufspielen(erste);

	const nachher = await app.profile();
	expect(nachher.slice(0, vorher.length)).toEqual(vorher);
	expect(nachher.slice(vorher.length)).toMatchObject([{ title: 'G Flat White' }]);
});

const GRENZEN: [feld: string, von: number, bis: number, beiFellow: string][] = [
	['dosis', 6, 30, 'dose'],
	['verhaeltnis', 1, 5, 'ratio'],
	['temperatur', 50, 94, 'temperature'],
	['vorbruehen.druck', 1, 9, 'preInfusionHoldPressure'],
	['vorbruehen.durchfluss', 1, 6.5, 'preInfusionFillFlowRate'],
	['vorbruehen.dauer', 1, 120, 'preInfusionDuration'],
	['stufen.2.druck', 1, 9, 'infusion.1.pressure'],
	['stufen.2.dauer', 1, 120, 'infusion.1.duration'],
	['abfall.druck', 1, 9, 'rampDownEndPressure'],
	['abfall.dauer', 1, 120, 'rampDownDuration'],
	['stufen', 1, 10, 'infusion.length']
];

function mitWert(feld: string, wert: number): Werte {
	const werte = structuredClone(ALLES);
	const { druckverlauf } = werte;
	if (feld === 'stufen') {
		druckverlauf.stufen = Array.from({ length: wert }, () => ({ druck: 9, dauer: 3 }));
		return werte;
	}
	const { vorbruehen, stufen, abfall } = druckverlauf;
	const teile: Record<string, object | null | undefined> = {
		vorbruehen,
		'stufen.2': stufen[1],
		abfall
	};
	const punkt = feld.lastIndexOf('.');
	Object.assign(teile[feld.slice(0, punkt)] ?? werte, { [feld.slice(punkt + 1)]: wert });
	return werte;
}

test('beide Grenzwerte kommen an, was darüber oder darunter liegt, wird vorher abgelehnt', async () => {
	const tippen = getippt();
	const spielen = (werte: Partial<Werte>, bohne = 'Nordlicht') =>
		aufspielen({ ...tippen, bohne, rezeptversion: { ...tippen.rezeptversion, ...werte } });
	const abgelehnt = async (lauf: () => Promise<unknown>, verstoesse: object[]) => {
		const anfragen = await anfragenBei(async () =>
			expect(await lauf()).toEqual({ ergebnis: 'ausserhalb-der-grenzen', verstoesse })
		);
		expect(anfragen).toEqual([]);
	};
	for (const [feld, von, bis, beiFellow] of GRENZEN) {
		for (const wert of [von, bis]) {
			const versuch = await spielen(mitWert(feld, wert));
			expect(versuch, `${feld} ${wert}`).toMatchObject({ ergebnis: 'aktiv' });
			expect(await aktives()).toHaveProperty(beiFellow, wert);
		}
		const daneben = feld === 'stufen' || feld === 'vorbruehen.druck' ? 1 : 0.1;
		for (const wert of [von - daneben, bis + daneben]) {
			await abgelehnt(() => spielen(mitWert(feld, wert)), [{ feld, wert, von, bis }]);
		}
	}

	await abgelehnt(
		() => spielen({ ...mitWert('vorbruehen.druck', 2.5), dosis: NaN }),
		[
			{ feld: 'dosis', wert: NaN, von: 6, bis: 30 },
			{ feld: 'vorbruehen.druck', wert: 2.5, von: 1, bis: 9, ganzzahlig: true }
		]
	);
	const laengsteBohne = `x${'ß'.repeat((5000 - 'x, Version 1'.length) / 2)}`;
	expect(await spielen({}, laengsteBohne)).toMatchObject({ ergebnis: 'aktiv' });
	expect(await aktives()).toHaveProperty('notes.length', 5000);
	await abgelehnt(
		() => spielen({ temperatur: 95 }, `${laengsteBohne}x`),
		[
			{ feld: 'temperatur', wert: 95, von: 50, bis: 94 },
			{ feld: 'notizen', wert: 5001, von: 1, bis: 5000 }
		]
	);
});

test('das aktive Profil gehört zu Person, Getränk und Rezeptversion oder ist ein fremdes', async () => {
	await neueFellow('gemessen');
	schritt = 1000;
	const helenas = getippt('H', 'latte');
	await aufspielen(helenas);
	const giangs = getippt();
	await aufspielen(giangs);
	schritt = 0;

	const eigenes = {
		ergebnis: 'eigenes',
		kuerzel: 'G',
		getraenk: 'flat-white',
		name: 'G Flat White',
		rezeptversionId: giangs.rezeptversion.id
	};
	const fremdes = { ergebnis: 'fremdes', name: 'G Flat White' };
	expect(await aktivesProfil()).toEqual(eigenes);
	const { activeProfileId } = await app.geraet();
	for (const [ziel, vorher, nachher] of [
		['fremd-1', eigenes, fremdes],
		[activeProfileId, fremdes, eigenes]
	] as const) {
		fellow.amDisplayWechseln(ziel);
		uhr += 3499;
		expect(await aktivesProfil()).toEqual(vorher);
		uhr += 1;
		expect(await aktivesProfil()).toEqual(nachher);
	}
}, 20_000);

test('ohne Fellow öffnet nichts eine Verbindung, und einer Weiterleitung folgt niemand', async () => {
	const tippen = getippt();
	const verbinden = vi.spyOn(Socket.prototype, 'connect');
	vi.stubEnv('FELLOW_HOST', undefined);
	expect(await aufspielen(tippen)).toEqual({ ergebnis: 'keine-fellow' });
	expect(await aktivesProfil()).toEqual({ ergebnis: 'keine-fellow' });
	expect(verbinden).not.toHaveBeenCalled();

	const umleitung = createServer((anfrage, antwort) => {
		antwort.writeHead(307, { Location: `${fellow.adresse}${anfrage.url}` }).end();
	});
	await new Promise<void>((bereit) => umleitung.listen(0, '127.0.0.1', bereit));
	const { port } = umleitung.address() as AddressInfo;
	vi.stubEnv('FELLOW_HOST', `http://127.0.0.1:${port}`);
	const amZiel = await anfragenBei(async () => {
		expect(await aufspielen(tippen)).toEqual(NICHT_ERREICHBAR);
		expect(await aktivesProfil()).toEqual(NICHT_ERREICHBAR);
	});
	expect(amZiel).toEqual([]);
	expect(verbinden).toHaveBeenCalled();
	verbinden.mockRestore();
	umleitung.closeAllConnections();
	umleitung.close();
});

test('gleichzeitige Tipps laufen nacheinander, und ein gescheiterter hält keinen auf', async () => {
	const erste = getippt();
	const zweite = erste.naechste(ALLES);
	await Promise.all([aufspielen(erste), aufspielen(zweite)]);
	expect(await eigene()).toMatchObject([{ notes: 'Nordlicht, Version 2', dose: 17.5 }]);

	await Promise.all([aufspielen(erste), aufspielen(getippt('H'))]);
	expect(await aktivesProfil()).toMatchObject({ kuerzel: 'H', name: 'H Flat White' });

	vi.stubEnv('FELLOW_HOST', 'http://127.0.0.1:1');
	const gescheitert = aufspielen(getippt('H'));
	vi.stubEnv('FELLOW_HOST', fellow.adresse);
	expect(await aufspielen(zweite)).toEqual({ ergebnis: 'aktiv', name: 'G Flat White' });
	expect(await gescheitert).toEqual(NICHT_ERREICHBAR);
	expect(await aktivesProfil()).toMatchObject({ rezeptversionId: zweite.rezeptversion.id });
});

test('nach 10 s ohne Erfolg ist die Maschine nicht erreichbar, und nichts geht mehr hinaus', async () => {
	const haengen = (anfrage: string) => () => stoeren(anfrage, { wirkt: false, antwort: 'haengen' });
	const giangs = getippt();
	const helenas = getippt('H');
	const bleibtUnsynchron = (an: boolean) => fellow.steuern({ schalter: 'synced-bleibt-false', an });
	zeitStellen();
	const messen = async (lauf: () => Promise<unknown>) => {
		const begonnen = performance.now();
		let dauer = NaN;
		const ergebnis = await imZeitraffer(
			lauf().finally(() => (dauer = performance.now() - begonnen))
		);
		expect(ergebnis).toEqual(NICHT_ERREICHBAR);
		const bisher = fellow.anfragen.length;
		await vorspulen(20_000);
		expect(fellow.anfragen).toHaveLength(bisher);
		return dauer;
	};

	for (const [name, einschalten, dauertGanz] of [
		['Anmelden hängt', haengen(ANMELDEN), true],
		['Lesen hängt', haengen(LESEN), true],
		['Anlegen hängt', haengen(ANLEGEN), true],
		['Umschalten hängt', haengen(UMSCHALTEN), true],
		['synced bleibt false', () => bleibtUnsynchron(true), true],
		['dauernd 503', () => fellow.stoeren(() => ({ wirkt: false, antwort: { status: 503 } })), false]
	] as const) {
		await neueFellow();
		einschalten();
		const dauer = await messen(() => aufspielen(giangs));
		expect(dauer, name).toBeLessThanOrEqual(10_000);
		if (dauertGanz) expect(dauer, name).toBe(10_000);

		await neueFellow();
		einschalten();
		const erster = aufspielen(giangs).finally(() => {
			nichtMehrStoeren();
			bleibtUnsynchron(false);
		});
		const zweiter = aufspielen(helenas);
		expect(await imZeitraffer(erster), name).toEqual(NICHT_ERREICHBAR);
		expect(await imZeitraffer(zweiter), name).toEqual(H_AKTIV);
	}

	await neueFellow();
	haengen(LESEN)();
	expect(await messen(aktivesProfil)).toBe(10_000);
}, 30_000);

test('nur eine klare Ablehnung heißt Login ungültig, und angemeldet wird einmal je Aufruf', async () => {
	vi.spyOn(console, 'error').mockImplementation(() => {});
	const tippen = getippt();
	zeitStellen();
	const mitStatus = (status: number): Stoerung => ({ wirkt: false, antwort: { status } });
	for (const [stoerung, erwartet] of [
		...[400, 401, 403, 404].map((status) => [mitStatus(status), LOGIN_UNGUELTIG] as const),
		...[408, 429, 500, 503].map((status) => [mitStatus(status), NICHT_ERREICHBAR] as const),
		[{ wirkt: false, antwort: 'abreissen' }, NICHT_ERREICHBAR],
		[{ wirkt: false, antwort: { status: 201, inhalt: {} } }, NICHT_ERREICHBAR]
	] as const) {
		for (const lauf of [() => aufspielen(tippen), aktivesProfil] as (() => Promise<unknown>)[]) {
			await neueFellow();
			stoeren(ANMELDEN, stoerung);
			const anfragen = await anfragenBei(async () => {
				expect(await imZeitraffer(lauf()), JSON.stringify(stoerung)).toEqual(erwartet);
				await vorspulen(60_000);
			});
			expect(anfragen.map(alsText), JSON.stringify(stoerung)).toEqual([ANMELDEN]);
		}
	}
});

test('ein abgelaufenes Token wird erneuert, ohne dass jemand etwas merkt', async () => {
	const erste = getippt();
	const zaehlen = async (lauf: () => Promise<unknown>) => {
		const anfragen = (await anfragenBei(lauf)).map(alsText);
		const wieOft = (gesucht: string) => anfragen.filter((text) => text === gesucht).length;
		return { angemeldet: wieOft(ANMELDEN), erneuert: wieOft(ERNEUERN) };
	};
	const aufspielenGelingt = async () => expect(await aufspielen(erste)).toEqual(G_AKTIV);

	const beideAufrufe = await zaehlen(async () => {
		await aufspielenGelingt();
		await aktivesProfil();
	});
	expect(beideAufrufe).toEqual({ angemeldet: 1, erneuert: 0 });

	fellow.steuern({ ereignis: 'token-ablaufen' });
	expect(await zaehlen(aufspielenGelingt)).toEqual({ angemeldet: 0, erneuert: 1 });

	for (const mitten of [ANLEGEN, UMSCHALTEN]) {
		app = await ansprechen(fellow.adresse);
		const vorhandene = await eigene();
		for (const { id } of vorhandene) {
			fellow.steuern({ ereignis: 'fellow-app-loeschen', profilId: id });
		}
		let istAbgelaufen = false;
		fellow.stoeren((angekommen) => {
			if (!istAbgelaufen && alsText(angekommen) === mitten) {
				istAbgelaufen = true;
				fellow.steuern({ ereignis: 'token-ablaufen' });
			}
			return undefined;
		});
		expect(await zaehlen(aufspielenGelingt), mitten).toEqual({ angemeldet: 0, erneuert: 1 });
		app = await ansprechen(fellow.adresse);
		expect(await eigene(), mitten).toHaveLength(1);
		expect(await aktives(), mitten).toMatchObject({ title: 'G Flat White' });
	}

	for (const an of [true, false]) fellow.steuern({ schalter: 'login-ungueltig', an });
	expect(await zaehlen(aufspielenGelingt)).toEqual({ angemeldet: 1, erneuert: 1 });
});

test('ein fremd geändertes Fellow-Profil wird überschrieben, ein gelöschtes entsteht neu', async () => {
	const tippen = getippt().naechste(ALLES);
	await aufspielen(tippen);
	const eigenes = await aktives();
	const profilId = String(eigenes?.id);
	const wirksame = (profil = {}) => ({ ...profil, settingsVersion: undefined });

	fellow.steuern({ ereignis: 'fellow-app-aendern', profilId });
	await app.senden('PATCH', `${GERAET}/profiles/${profilId}`, {
		title: 'Umbenannt',
		notes: 'Aus der Fellow-App',
		preInfusionEnabled: false,
		rampDownDuration: 9,
		infusion: [{ pressure: 3, duration: 5 }],
		settingsVersion: (await app.geraet()).settingsVersion + 1
	});
	expect(await aktives()).toMatchObject({ title: 'Umbenannt', dose: 18 });
	expect(await aufspielen(tippen)).toEqual(G_AKTIV);
	expect(wirksame(await aktives())).toEqual(wirksame(eigenes));

	fellow.steuern({ ereignis: 'fellow-app-loeschen', profilId });
	expect(await aufspielen(tippen)).toEqual(G_AKTIV);
	const neues = await aktives();
	expect(neues?.id).not.toBe(profilId);
	expect(wirksame(neues)).toEqual({ ...wirksame(eigenes), id: neues?.id });
	expect(await eigene()).toHaveLength(1);
});

test('das neunte Fellow-Profil verdrängt das am längsten nicht angetippte, nie das aktive', async () => {
	datenbank().exec("INSERT INTO person (name, kuerzel) VALUES ('Kim', 'K')");
	let minute = 0;
	const antippen = async (eingabe: Parameters<typeof aufspielen>[0]) => {
		const jetzt = new Date(JETZT.getTime() + ++minute * 60_000);
		expect(await aufspielen({ ...eingabe, jetzt })).toMatchObject({ ergebnis: 'aktiv' });
		return String((await aktives())?.id);
	};
	const getraenke = ['flat-white', 'cappuccino', 'latte', 'espresso'] as const;
	const acht = ['G', 'H'].flatMap((kuerzel) =>
		getraenke.map((getraenk) => getippt(kuerzel, getraenk))
	);
	const ids: string[] = [];
	for (const eingabe of acht) ids.push(await antippen(eingabe));
	const [gFlat, gCappuccino, gLatte] = acht;
	if (!gFlat || !gCappuccino || !gLatte) throw new Error('Es fehlen Getränke');
	expect(await antippen(gFlat)).toBe(ids[0]);

	const verdraengtBei = async (kuerzel: string, getraenk: Getraenk) => {
		const vorher = await app.profile();
		const neue = await antippen(getippt(kuerzel, getraenk));
		const nachher = await app.profile();
		expect(nachher.at(-1)?.id).toBe(neue);
		const uebrige = new Set(nachher.map(({ id }) => id));
		expect(nachher.slice(0, -1)).toEqual(vorher.filter(({ id }) => uebrige.has(id)));
		return vorher.filter(({ id }) => !uebrige.has(id)).map(({ id }) => id);
	};
	expect(await verdraengtBei('K', 'flat-white')).toEqual([ids[1]]);

	fellow.amDisplayWechseln(String(ids[2]));
	expect(await verdraengtBei('K', 'cappuccino')).toEqual([ids[3]]);

	fellow.steuern({ ereignis: 'fellow-app-loeschen', profilId: String(ids[7]) });
	expect(await verdraengtBei('K', 'latte')).toEqual([]);
	expect(await eigene()).toHaveLength(8);

	const wieder = await antippen(gCappuccino);
	expect(ids).not.toContain(wieder);
	expect(await eigene()).toHaveLength(8);
	expect(await profilAuf(String(ids[2]))).toBeUndefined();
	expect(await profilAuf('fremd-1')).toMatchObject({ title: 'G Flat White' });
});

test('nach einem unbestätigten Umschalten gilt am Ende das zuletzt Angetippte', async () => {
	const giangs = getippt();
	const helenas = getippt('H');
	const helenasNeue = helenas.naechste(ALLES);
	const aktiverName = async () => (await aktives())?.title;
	zeitStellen();
	for (const nochmalHelena of [false, true]) {
		await neueFellow('gemessen', () => performance.now());
		expect(await imZeitraffer(aufspielen(helenas))).toEqual(H_AKTIV);
		expect(await imZeitraffer(aufspielen(giangs))).toEqual(G_AKTIV);

		fellow.steuern({ schalter: 'synced-bleibt-false', an: true });
		const anfragen = await anfragenBei(async () => {
			const lauf = aufspielen(helenasNeue);
			await vorspulen(8500);
			fellow.steuern({ schalter: 'synced-bleibt-false', an: false });
			expect(await imZeitraffer(lauf)).toEqual(NICHT_ERREICHBAR);
		});
		expect(anfragen.map(alsText)).toContain(UMSCHALTEN);
		expect(await aktiverName()).toBe('G Flat White');

		expect(await imZeitraffer(aufspielen(giangs))).toEqual(G_AKTIV);
		if (nochmalHelena) {
			while ((await aktiverName()) !== 'H Flat White') await vorspulen(100);
			expect(await imZeitraffer(aufspielen(helenasNeue))).toEqual(H_AKTIV);
		}
		await vorspulen(10_000);
		expect(await aktiverName()).toBe(nochmalHelena ? 'H Flat White' : 'G Flat White');

		const letzte = nochmalHelena ? helenasNeue : giangs;
		await vorspulen(60_000);
		expect(await geschriebenBei(() => imZeitraffer(aufspielen(letzte)))).toEqual([]);
	}
}, 30_000);

test('ohne offenes Schreiben hält ein fehlendes synced nicht auf, ein falsches schon', async () => {
	const tippen = getippt();
	zeitStellen();
	const gelingt = async () => expect(await imZeitraffer(aufspielen(tippen))).toEqual(G_AKTIV);
	await gelingt();
	const profilId = (await app.geraet()).activeProfileId;
	await syncedWeglassen();
	const anfragen = await anfragenBei(gelingt);
	expect(anfragen.map(alsText)).toEqual(['GET /v1/devices', LESEN, `GET ${GERAET}`]);

	fellow.amDisplayWechseln('werk-3');
	expect(await geschriebenBei(gelingt)).toEqual(['PATCH /active-profile']);
	expect((await app.geraet()).activeProfileId).toBe(profilId);

	nichtMehrStoeren();
	unsynchronHalten(true);
	for (let mal = 0; mal < 2; mal++) fellow.steuern({ ereignis: 'fellow-app-aendern', profilId });
	expect(await aktives()).toMatchObject({ dose: 18, synced: false });
	const waehrendFalse = await geschriebenBei(async () => {
		expect(await scheitertNachZehnSekunden(aufspielen(tippen))).toBe(10_000);
		for (const aufloesen of [syncedWeglassen, async () => unsynchronHalten(false)]) {
			nichtMehrStoeren();
			const lauf = aufspielen(tippen);
			await vorspulen(2000);
			await aufloesen();
			expect(await imZeitraffer(lauf)).toEqual(G_AKTIV);
		}
	});
	expect(waehrendFalse).toEqual([]);
});

test('ein Schreiben ohne synced bleibt offen, und das nächste Antippen wiederholt es einmal', async () => {
	const erste = getippt();
	const zweite = erste.naechste(ALLES);
	zeitStellen();
	expect(await imZeitraffer(aufspielen(erste))).toEqual(G_AKTIV);
	const aendern = `PATCH /profiles/${(await app.geraet()).activeProfileId}`;

	unsynchronHalten(true);
	const zuerst = await geschriebenBei(async () => {
		const lauf = scheitertNachZehnSekunden(aufspielen(zweite));
		await vorspulen(2000);
		expect(await aktives()).toMatchObject({ dose: 17.5, synced: false });
		await syncedWeglassen();
		expect(await lauf).toBe(10_000);
	});
	expect(zuerst).toEqual([aendern]);
	expect(await aktivesProfil()).toMatchObject({ rezeptversionId: erste.rezeptversion.id });

	const danach = await geschriebenBei(async () => {
		const lauf = aufspielen(zweite);
		await vorspulen(2000);
		expect(await aktivesProfil()).toMatchObject({ rezeptversionId: erste.rezeptversion.id });
		unsynchronHalten(false);
		nichtMehrStoeren();
		expect(await imZeitraffer(lauf)).toEqual(G_AKTIV);
	});
	expect(danach).toEqual([aendern, 'PATCH /active-profile']);
	expect(await aktivesProfil()).toMatchObject({ rezeptversionId: zweite.rezeptversion.id });
});

test('nur was keine Störung ist, wird gemeldet, einmal und ohne Geheimnisse', async () => {
	vi.stubEnv('SENTRY_DSN', 'https://d8f9e1a597f811f841a68d9712a7064f@o1.ingest.de.sentry.io/2');
	const imLog = vi.spyOn(console, 'error').mockImplementation(() => {});
	const umschlaege: string[] = [];
	const aufnehmen = () =>
		meldungenStarten((optionen) =>
			createTransport(optionen, async ({ body }) => {
				umschlaege.push(String(body));
				return { statusCode: 200 };
			})
		);
	const gesendet = vi.spyOn(globalThis, 'fetch');
	const geheimnisse = () => [
		'erfunden@example.invalid',
		'erfunden',
		...gesendet.mock.calls.flatMap(
			([, init]) => new Headers(init?.headers).get('Authorization')?.replace('Bearer ', '') ?? []
		)
	];
	const erste = getippt();
	const zweite = erste.naechste(ALLES);
	const ablehnen = () => ({ status: 400, inhalt: { message: [`dose: ${geheimnisse().join()}`] } });

	for (const [anfrage, antworten, anzahl] of [
		[`PATCH ${GERAET}/profiles/`, ablehnen, 1],
		[LESEN, () => ({ status: 200, inhalt: { profile: [] } }), 1],
		[LESEN, () => ({ status: 200, inhalt: [{ title: 'G Flat White', folder: 'custom' }] }), 1],
		[`GET ${GERAET}`, () => ({ status: 200, inhalt: {} }), 1],
		[`GET ${GERAET}`, () => ({ status: 200, inhalt: { settingsVersion: 2_000_000_000 } }), 1],
		[
			`GET ${GERAET}`,
			() => ({ status: 200, inhalt: { settingsVersion: 2_000_000_000, activeProfileId: '' } }),
			1
		],
		[LESEN, () => ({ status: 503 }), 0],
		[LESEN, () => 'abreissen' as const, 0],
		[ANMELDEN, null, 0]
	] as const) {
		const laeufe: (() => Promise<unknown>)[] = [() => aufspielen(zweite)];
		if (antworten !== ablehnen) laeufe.push(aktivesProfil);
		for (const lauf of laeufe) {
			await neueFellow();
			await aufspielen(erste);
			umschlaege.length = 0;
			imLog.mockClear();
			aufnehmen();
			if (antworten === null) fellow.steuern({ schalter: 'login-ungueltig', an: true });
			else {
				fellow.stoeren((angekommen) =>
					alsText(angekommen).replace(/(?<=^PATCH .*\/)[^/]+$/, '') === anfrage
						? { wirkt: false, antwort: antworten() }
						: undefined
				);
			}
			const anfragen = await anfragenBei(async () =>
				expect(await lauf()).toEqual(antworten ? NICHT_ERREICHBAR : LOGIN_UNGUELTIG)
			);
			const geschrieben = anfragen.filter(
				({ methode, pfad }) => methode !== 'GET' && pfad.startsWith(GERAET)
			);
			expect(geschrieben, String(antworten)).toHaveLength(antworten === ablehnen ? 1 : 0);
			expect(umschlaege, String(antworten)).toHaveLength(anzahl);
			expect(imLog).toHaveBeenCalledTimes(anzahl);
			const gemeldet = `${umschlaege.join()} ${inspect(imLog.mock.calls)}`;
			for (const wert of geheimnisse()) expect(gemeldet).not.toContain(wert);
			if (antworten === ablehnen) expect(gemeldet).toContain('dose: █');
		}
	}
});
