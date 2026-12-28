import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import {
	simulierteFellowStarten,
	type Angekommen,
	type SimulierteFellow,
	type Stoerung
} from '../simulierte-fellow';
import {
	ansprechen,
	GERAET,
	imZeitraffer,
	vorspulen,
	zeitStellen
} from '../simulierte-fellow/vorbereitung';
import { abgleichen } from './index';

const EMAIL = 'erfunden@example.invalid';
const PASSWORT = 'ein-erfundenes-Passwort';
const UMSCHALTEN = `PATCH ${GERAET}/active-profile`;
const ANLEGEN = `POST ${GERAET}/profiles`;
const AUFLISTEN = `GET ${GERAET}/profiles`;
const alsText = ({ methode, pfad }: Angekommen) => `${methode} ${pfad}`;

let fellow: SimulierteFellow;
let app: Awaited<ReturnType<typeof ansprechen>>;
let eigenes: string;
let ordner: string;

beforeEach(() => {
	ordner = mkdtempSync(join(tmpdir(), 'bohnzo-abgleich-'));
	zugangSchreiben(`FELLOW_EMAIL=${EMAIL}\nFELLOW_PASSWORT=${PASSWORT}\n`);
	zeitStellen();
});

afterEach(async () => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	await fellow.beenden();
	rmSync(ordner, { recursive: true });
});

function zugangSchreiben(inhalt: string) {
	writeFileSync(join(ordner, '.env'), inhalt);
}

async function fellowStarten(tempo: 'sofort' | 'gemessen' = 'sofort') {
	fellow = await simulierteFellowStarten({ port: 0, tempo, uhr: () => performance.now() });
	app = await ansprechen(fellow.adresse);
	eigenes = await app.anlegen({ title: 'G Milchgetraenk' });
	const { settingsVersion } = await app.geraet();
	await app.senden('PATCH', `${GERAET}/active-profile`, {
		profileId: eigenes,
		settingsVersion: settingsVersion + 1
	});
	await vorspulen(4000);
}

const maschine = async () => {
	const { activeProfileId } = await app.geraet();
	return { aktiv: activeProfileId, profile: await app.profile() };
};

async function abgleichStarten({
	istTerminal = true,
	eingabe = 'echte Fellow',
	umgebung = {},
	abbruch = new AbortController().signal
}: {
	istTerminal?: boolean;
	eingabe?: string;
	umgebung?: Record<string, string>;
	abbruch?: AbortSignal;
} = {}) {
	const zeilen: string[] = [];
	const bisher = fellow.anfragen.length;
	const istBestanden = await imZeitraffer(
		abgleichen({
			argumente: ['--echt'],
			echteAdresse: fellow.adresse,
			ordner,
			umgebung,
			abbruch,
			terminal: {
				istTerminal,
				zeigen: (zeile) => zeilen.push(zeile),
				fragen: async (frage) => {
					zeilen.push(frage);
					return eingabe;
				}
			}
		})
	);
	const text = zeilen.join('\n');
	const tokens = vi
		.mocked(globalThis.fetch)
		.mock.calls.flatMap(
			([, init]) => new Headers(init?.headers).get('Authorization')?.replace('Bearer ', '') ?? []
		);
	for (const geheim of [EMAIL, PASSWORT, ...tokens]) expect(text).not.toContain(geheim);
	return { istBestanden, text, anfragen: fellow.anfragen.slice(bisher).map(alsText) };
}

const bestandene = (text: string) =>
	[...text.matchAll(/^bestanden +(\d)/gm)].map(([, nummer]) => Number(nummer));

test('der Abgleich besteht gegen die simulierte Fellow und nennt, was abweicht', async () => {
	await fellowStarten('gemessen');
	const vorher = await maschine();
	const { istBestanden, text } = await abgleichStarten();
	expect(istBestanden, text).toBe(true);
	expect(bestandene(text)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
	expect(text).toMatch(/^Hinweis: 18 von 19 Profilen ohne synced\nbestanden +2\./m);
	expect(await maschine()).toEqual(vorher);

	let angelegte = 0;
	fellow.stoeren((angekommen) => {
		if (alsText(angekommen) !== ANLEGEN || ++angelegte !== 2) return undefined;
		return { wirkt: true, antwort: { status: 400, inhalt: { message: ['dose: too big'] } } };
	});
	const abweichend = await abgleichStarten();
	expect(abweichend.istBestanden).toBe(false);
	expect(bestandene(abweichend.text)).toEqual([1, 2, 3, 5, 6, 7, 8]);
	expect(abweichend.text).toMatch(/^ABGEWICHEN +4\. .*ratio/m);
	expect(await maschine()).toEqual(vorher);

	const vergangenSeit = new Map<string, number>();
	const vergangen = (anfrage: string) =>
		performance.now() - (vergangenSeit.get(anfrage) ?? Infinity);
	angelegte = 0;
	let istVerspaetet = false;
	fellow.steuern({ schalter: 'synced-bleibt-false', an: true });
	fellow.stoeren((angekommen) => {
		const anfrage = alsText(angekommen);
		if (anfrage === ANLEGEN && ++angelegte === 3) vergangenSeit.set(ANLEGEN, performance.now());
		if (anfrage === UMSCHALTEN) vergangenSeit.set(UMSCHALTEN, performance.now());
		if (vergangen(ANLEGEN) >= 16_000) {
			fellow.steuern({ schalter: 'synced-bleibt-false', an: false });
		}
		if (anfrage === `GET ${GERAET}` && !istVerspaetet && vergangen(UMSCHALTEN) >= 1500) {
			istVerspaetet = true;
			vi.advanceTimersByTime(9000);
		}
		const istNochNichtGelistet = vergangen(ANLEGEN) >= 0 && vergangen(ANLEGEN) < 8000;
		return anfrage === AUFLISTEN && istNochNichtGelistet
			? { wirkt: false, antwort: { status: 200, inhalt: vorher.profile } }
			: undefined;
	});
	const zuSpaet = await abgleichStarten();
	expect(zuSpaet.istBestanden).toBe(false);
	expect(bestandene(zuSpaet.text), zuSpaet.text).toEqual([1, 2, 3, 4, 6, 8]);
	expect(zuSpaet.text).toMatch(/^ABGEWICHEN +5\. .*synced/m);
	expect(zuSpaet.text).toMatch(/^ABGEWICHEN +7\. /m);
	expect(await maschine()).toEqual(vorher);
});

test('ändern sich fremde Profile während des Abgleichs, stehen die Werte davor und danach da', async () => {
	await fellowStarten();
	const vorher = await maschine();
	const mitWerten = (werte: Record<string, object>) =>
		vorher.profile.map((profil) => ({ ...profil, ...werte[profil.id] }));
	const langerText = (mitte: string) => `${'x'.repeat(70)}${mitte}${'y'.repeat(70)}`;
	const davor = mitWerten({
		'werk-1': { updatedAt: 1, erfunden: { updatedAt: 1, marke: 'gleich', stand: null } },
		'fremd-2': { notes: langerText('alt') }
	});
	const danach = mitWerten({
		'werk-1': {
			dose: '18',
			infusion: [{ duration: 25, pressure: 8.5 }, { duration: 5 }],
			updatedAt: 2,
			erfunden: { updatedAt: 2, marke: 'gleich', neu: ['a\nb'] }
		},
		'fremd-2': { dose: undefined, notes: langerText('neu'), erfunden: { marke: 'neu' } }
	});
	let liste: typeof davor | undefined = davor;
	fellow.stoeren((angekommen) => {
		const anfrage = alsText(angekommen);
		if (anfrage === ANLEGEN) liste = undefined;
		if (anfrage.startsWith('DELETE')) liste = danach;
		return anfrage === AUFLISTEN && liste
			? { wirkt: false, antwort: { status: 200, inhalt: liste } }
			: undefined;
	});

	const { istBestanden, text } = await abgleichStarten();
	expect(istBestanden).toBe(false);
	expect(bestandene(text)).toEqual([1, 2, 3, 4, 5, 6, 7]);
	expect(text.slice(text.indexOf('ABGEWICHEN')).split('\n')).toEqual([
		'ABGEWICHEN    8. Zurückschalten und Löschen, alle anderen Profile sind unverändert: „Werksprofil 1“ geändert: dose, infusion, erfunden; „Ohne alles“ geändert: notes, dose, erfunden',
		'„Werksprofil 1“',
		'  dose',
		'    davor: 18',
		'    danach: "18"',
		'  infusion[0].pressure',
		'    davor: 9',
		'    danach: 8.5',
		'  infusion[1]',
		'    davor: fehlte',
		'    danach: {"duration":5}',
		'  erfunden.updatedAt',
		'    davor: 1',
		'    danach: 2',
		'  erfunden.stand',
		'    davor: null',
		'    danach: fehlt jetzt',
		'  erfunden.neu',
		'    davor: fehlte',
		'    danach: ["a\\nb"]',
		'„Ohne alles“',
		'  notes',
		expect.stringMatching(/^ {4}davor: (?=.{1,60}$)…x+alty+…$/),
		expect.stringMatching(/^ {4}danach: (?=.{1,60}$)…x+neuy+…$/),
		'  dose',
		'    davor: 18',
		'    danach: fehlt jetzt',
		'  erfunden',
		'    davor: fehlte',
		'    danach: {"marke":"neu"}',
		'Der Abgleich ist nicht bestanden.'
	]);
	fellow.stoeren(() => undefined);
	expect(await maschine()).toEqual(vorher);
});

test('was Fellow in device selbst führt, gilt nicht als Änderung an einem fremden Profil', async () => {
	await fellowStarten();
	const vorher = await maschine();
	const mitGeraet = (device: object) =>
		vorher.profile.map((profil) => (profil.id === 'werk-1' ? { ...profil, device } : profil));
	async function abgleichenMit(danach: object) {
		let liste: ReturnType<typeof mitGeraet> | undefined = mitGeraet({
			settingsVersion: 1,
			updatedAt: 1,
			erfunden: 'gleich'
		});
		fellow.stoeren((angekommen) => {
			const anfrage = alsText(angekommen);
			if (anfrage === ANLEGEN) liste = undefined;
			if (anfrage.startsWith('DELETE')) liste = mitGeraet(danach);
			return anfrage === AUFLISTEN && liste
				? { wirkt: false, antwort: { status: 200, inhalt: liste } }
				: undefined;
		});
		return abgleichStarten();
	}

	const nurGefuehrtes = await abgleichenMit({
		settingsVersion: 2,
		updatedAt: 2,
		erfunden: 'gleich'
	});
	expect(nurGefuehrtes.istBestanden, nurGefuehrtes.text).toBe(true);

	const { istBestanden, text } = await abgleichenMit({
		settingsVersion: 3,
		updatedAt: 3,
		erfunden: 'anders'
	});
	expect(istBestanden).toBe(false);
	expect(text.slice(text.indexOf('ABGEWICHEN')).split('\n')).toEqual([
		'ABGEWICHEN    8. Zurückschalten und Löschen, alle anderen Profile sind unverändert: „Werksprofil 1“ geändert: device',
		'„Werksprofil 1“',
		'  device.erfunden',
		'    davor: "gleich"',
		'    danach: "anders"',
		'Der Abgleich ist nicht bestanden.'
	]);
	fellow.stoeren(() => undefined);
	expect(await maschine()).toEqual(vorher);
});

test('nach jedem Abriss und nach Strg+C ist die Maschine wieder wie vorher', async () => {
	await fellowStarten();
	const vorher = await maschine();
	const { anfragen } = await abgleichStarten();
	expect(anfragen.length).toBeGreaterThan(20);
	for (const wirkt of [false, true]) {
		for (const [stelle, anfrage] of anfragen.entries()) {
			const ab = fellow.anfragen.length + stelle + 1;
			fellow.stoeren(() =>
				fellow.anfragen.length === ab ? { wirkt, antwort: 'abreissen' } : undefined
			);
			const { text } = await abgleichStarten();
			const wo = `${stelle} ${anfrage}, ${wirkt ? 'nach' : 'vor'} der Wirkung\n${text}`;
			expect(fellow.anfragen.length, wo).toBeGreaterThanOrEqual(ab);
			expect(await maschine(), wo).toEqual(vorher);
		}
	}

	const vorhandenes = (): Stoerung => ({
		wirkt: true,
		antwort: { status: 201, inhalt: { id: 'fremd-1' } }
	});
	let angelegte = 0;
	fellow.stoeren((angekommen) =>
		alsText(angekommen) === ANLEGEN && ++angelegte === 3 ? vorhandenes() : undefined
	);
	const mitFalscherId = await abgleichStarten();
	expect(mitFalscherId.istBestanden).toBe(false);
	expect(mitFalscherId.anfragen.join()).not.toContain('PATCH');
	expect(await maschine()).toEqual(vorher);

	await fellow.beenden();
	await fellowStarten('gemessen');
	const vorDemAbbruch = await maschine();
	const abbruch = new AbortController();
	let helenas: Promise<string> | undefined;
	fellow.stoeren((angekommen) => {
		if (alsText(angekommen) !== UMSCHALTEN) return undefined;
		abbruch.abort();
		helenas ??= app.anlegen({ title: 'Von Helena' });
		return undefined;
	});
	const abgebrochen = await abgleichStarten({ abbruch: abbruch.signal });
	expect(abgebrochen.istBestanden).toBe(false);
	await vorspulen(10_000);
	const { aktiv, profile } = await maschine();
	expect(aktiv).toBe(vorDemAbbruch.aktiv);
	expect(profile.slice(0, -1)).toEqual(vorDemAbbruch.profile);
	expect(profile.at(-1)).toMatchObject({ id: await helenas, title: 'Von Helena' });
}, 60_000);

test('ohne Zustimmung eines Menschen kommt bei der echten Fellow nichts an', async () => {
	await fellowStarten();
	const pfad = join(ordner, '.env');
	rmSync(pfad);
	for (const [einstellungen, grund] of [
		[{ istTerminal: false }, 'Terminal'],
		[{ umgebung: { CI: '' } }, 'CI'],
		[{ umgebung: { CLAUDECODE: '1' } }, 'CLAUDECODE'],
		[{ umgebung: { CODEX_SANDBOX: 'seatbelt' } }, 'CODEX_SANDBOX'],
		[{ eingabe: 'echte fellow' }, 'nicht zugestimmt'],
		[{ eingabe: '' }, 'nicht zugestimmt']
	] as const) {
		const { istBestanden, text, anfragen } = await abgleichStarten(einstellungen);
		expect(istBestanden, grund).toBe(false);
		expect(text).toContain(grund);
		expect(text, grund).not.toContain(pfad);
		expect(anfragen, grund).toEqual([]);
	}

	const fehlt = [
		[null, 'FELLOW_EMAIL'],
		[null, 'FELLOW_PASSWORT'],
		[`FELLOW_PASSWORT=${PASSWORT}`, 'FELLOW_EMAIL'],
		[`FELLOW_EMAIL=${EMAIL}\nFELLOW_PASSWORT=`, 'FELLOW_PASSWORT']
	] as const;
	for (const [inhalt, name] of fehlt) {
		if (inhalt !== null) zugangSchreiben(inhalt);
		const { istBestanden, text, anfragen } = await abgleichStarten();
		expect(istBestanden, name).toBe(false);
		expect(text).toContain(pfad);
		expect(text).toContain(name);
		expect(anfragen, name).toEqual([]);
	}

	zugangSchreiben(`FELLOW_EMAIL=${EMAIL}\nFELLOW_PASSWORT=${PASSWORT}\n`);
	const { istBestanden, text } = await abgleichStarten();
	expect(istBestanden, text).toBe(true);
	expect(process.env).not.toHaveProperty('FELLOW_EMAIL', EMAIL);
});
