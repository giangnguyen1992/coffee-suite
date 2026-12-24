import { createServer } from 'node:http';
import { Socket, type AddressInfo } from 'node:net';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { simulierteFellowStarten, type SimulierteFellow } from '../../../simulierte-fellow';
import { ansprechen, GERAET } from '../../../simulierte-fellow/vorbereitung';
import { datenbank, datenbankStarten } from '../datenbank';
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

async function fellowStarten(tempo: 'sofort' | 'gemessen' = 'sofort') {
	uhr = JETZT.getTime();
	schritt = 0;
	fellow = await simulierteFellowStarten({ port: 0, tempo, uhr: () => (uhr += schritt) });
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
	vi.unstubAllEnvs();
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
	return { kuerzel, getraenk, bohne, rezeptversion: beste, jetzt: JETZT, naechste };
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

	await fellow.beenden();
	await fellowStarten();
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
	await fellow.beenden();
	await fellowStarten('gemessen');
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
	await fellow.beenden();
	await fellowStarten('gemessen');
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
		await expect(aufspielen(tippen)).rejects.toThrow();
		await expect(aktivesProfil()).rejects.toThrow();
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
	const gescheitert = expect(aufspielen(getippt('H'))).rejects.toThrow();
	vi.stubEnv('FELLOW_HOST', fellow.adresse);
	expect(await aufspielen(zweite)).toEqual({ ergebnis: 'aktiv', name: 'G Flat White' });
	await gescheitert;
	expect(await aktivesProfil()).toMatchObject({ rezeptversionId: zweite.rezeptversion.id });
});
