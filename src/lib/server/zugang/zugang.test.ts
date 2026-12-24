import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { freischalten, istFreigeschaltet, passwortPruefen } from './index';

const SEKUNDE = 1000;
const STUNDE = 3600 * SEKUNDE;
const TAG = 24 * STUNDE;
const START = Date.UTC(2026, 11, 24, 8);

beforeEach(() => {
	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-erfundener-Schluessel-mit-ueber-32-Zeichen');
});
afterEach(() => vi.unstubAllEnvs());

test('nach fünf falschen Eingaben ist 60 Sekunden Schluss, auch für die richtige', async () => {
	const falschEingeben = (anzahl: number, jetzt: number) =>
		Array.from({ length: anzahl }, () => passwortPruefen('Tee', jetzt));

	expect(falschEingeben(4, START)).toEqual(Array(4).fill('falsch'));
	expect(passwortPruefen('Tee', START)).toBe('gesperrt');
	expect(passwortPruefen('Bohnenkaffee', START)).toBe('gesperrt');
	expect(passwortPruefen('Bohnenkaffee', START + 59 * SEKUNDE)).toBe('gesperrt');
	expect(passwortPruefen('Bohnenkaffee', START + 60 * SEKUNDE)).toBe('richtig');

	const spaeter = START + STUNDE;
	expect(falschEingeben(4, spaeter)).toEqual(Array(4).fill('falsch'));
	expect(passwortPruefen('Bohnenkaffee', spaeter)).toBe('richtig');
	expect(falschEingeben(4, spaeter)).toEqual(Array(4).fill('falsch'));
	expect(passwortPruefen('Bohnenkaffee', spaeter)).toBe('richtig');

	const gleichzeitig = await Promise.all(
		Array.from({ length: 10 }, async () => passwortPruefen('Tee', spaeter))
	);
	expect(gleichzeitig.filter((urteil) => urteil === 'falsch')).toHaveLength(4);
	expect(gleichzeitig.filter((urteil) => urteil === 'gesperrt')).toHaveLength(6);

	const nachDerPause = spaeter + 60 * SEKUNDE;
	expect(falschEingeben(4, nachDerPause)).toEqual(Array(4).fill('falsch'));
	expect(passwortPruefen('Bohnenkaffee', nachDerPause)).toBe('richtig');
});

test('das Cookie gilt 365 Tage, wird nach 24 Stunden erneuert und lässt sich nicht fälschen', () => {
	const geraet = new Geraet();
	geraet.freischalten(START);
	const erstes = geraet.cookie;

	expect(geraet.istFreigeschaltet(START + TAG)).toBe(true);
	expect(geraet.cookie).toBe(erstes);
	expect(geraet.istFreigeschaltet(START + TAG + 1)).toBe(true);
	expect(geraet.cookie).not.toBe(erstes);
	expect(geraet.istFreigeschaltet(START + TAG + 1 + 365 * TAG)).toBe(true);

	expect(geraet.optionen).toHaveLength(3);
	for (const optionen of geraet.optionen) {
		expect(optionen).toEqual({
			httpOnly: true,
			secure: true,
			sameSite: 'lax',
			path: '/',
			maxAge: 31_536_000
		});
	}

	const gilt = (cookie: string | undefined, jetzt = START) =>
		new Geraet(cookie).istFreigeschaltet(jetzt);
	expect(gilt(erstes, START + 365 * TAG)).toBe(true);
	expect(gilt(erstes, START + 365 * TAG + 1)).toBe(false);

	const [zeitpunkt = '', signatur = ''] = erstes?.split('.') ?? [];
	const letztes = signatur.charCodeAt(signatur.length - 1);
	const andereSignatur = signatur.slice(0, -1) + String.fromCharCode(letztes + 1);
	expect(gilt(`${zeitpunkt}.${signatur}`)).toBe(true);
	expect(gilt(`${Number(zeitpunkt) + 1}.${signatur}`)).toBe(false);
	expect(gilt(`${zeitpunkt}.${andereSignatur}`)).toBe(false);
	expect(gilt(`${zeitpunkt}.`)).toBe(false);
	expect(gilt(zeitpunkt)).toBe(false);
	expect(gilt('')).toBe(false);
	expect(gilt(undefined)).toBe(false);

	vi.stubEnv('HAUSHALTSPASSWORT', 'Neues Passwort');
	expect(gilt(erstes)).toBe(false);
	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	expect(gilt(erstes)).toBe(true);
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-anderer-Schluessel-mit-ueber-32-Zeichen');
	expect(gilt(erstes)).toBe(false);
});

class Geraet {
	optionen: object[] = [];

	constructor(public cookie?: string) {}

	freischalten(jetzt: number) {
		freischalten(this.#cookies, jetzt);
	}

	istFreigeschaltet(jetzt: number) {
		return istFreigeschaltet(this.#cookies, jetzt);
	}

	#cookies = {
		get: () => this.cookie,
		set: (_name: string, wert: string, optionen: object = {}) => {
			this.cookie = wert;
			this.optionen.push(optionen);
		}
	};
}
