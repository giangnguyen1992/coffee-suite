import { createTransport } from '@sentry/node';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { meldungenStarten } from '../meldung';
import { freischalten, istFreigeschaltet, passwortPruefen } from './index';

const MINUTE = 60 * 1000;
const TAG = 24 * 60 * MINUTE;
const START = Date.UTC(2026, 11, 24, 8);

beforeEach(() => {
	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-erfundener-Schluessel-mit-ueber-32-Zeichen');
});
afterEach(() => {
	vi.unstubAllEnvs();
	vi.restoreAllMocks();
	meldungenStarten();
});

test('jede weitere Sperre dauert länger, bis das Passwort stimmt oder 24 Stunden Ruhe war', () => {
	let uhr = START;
	const falschEingeben = (anzahl: number) =>
		Array.from({ length: anzahl }, () => passwortPruefen('Tee', uhr));
	const viermalFalsch = Array(4).fill({ urteil: 'falsch' });
	const sperren = (minuten: number) => {
		expect(falschEingeben(5)).toEqual([...viermalFalsch, { urteil: 'gesperrt', minuten }]);
		uhr += minuten * MINUTE;
	};

	for (const minuten of [1, 2, 4, 8, 15, 15]) {
		sperren(minuten);
		expect(passwortPruefen('Bohnenkaffee', uhr - 1)).toEqual({ urteil: 'gesperrt', minuten: 1 });
	}
	uhr += TAG - 1;
	sperren(15);
	expect(falschEingeben(4)).toEqual(viermalFalsch);
	uhr += TAG;
	expect(falschEingeben(1)).toEqual([{ urteil: 'gesperrt', minuten: 1 }]);
	uhr += MINUTE;

	sperren(2);
	expect(falschEingeben(4)).toEqual(viermalFalsch);
	expect(passwortPruefen('Bohnenkaffee', uhr)).toEqual({ urteil: 'richtig' });
	sperren(1);
	sperren(2);
	sperren(4);
	uhr -= 2 * MINUTE;
	expect(falschEingeben(1)).toEqual([{ urteil: 'gesperrt', minuten: 2 }]);
	uhr -= 1;
	expect(falschEingeben(1)).toEqual([{ urteil: 'gesperrt', minuten: 3 }]);
});

test('von mehreren Sperren hintereinander wird nur die erste gemeldet, ohne Passwort und Eingabe', () => {
	vi.stubEnv('SENTRY_DSN', 'https://d8f9e1a597f8@o45116.ingest.de.sentry.io/45116255');
	const imLog = vi.spyOn(console, 'error').mockImplementation(() => {});
	const senden = vi.fn(async (_anfrage: { body: unknown }) => ({ statusCode: 200 }));
	meldungenStarten((optionen) => createTransport(optionen, senden));
	let uhr = START + 30 * TAG;
	const sperren = () => {
		for (let versuch = 1; versuch <= 5; versuch++) passwortPruefen('Kräutertee', uhr);
		uhr += 15 * MINUTE;
	};

	for (let sperre = 1; sperre <= 3; sperre++) sperren();
	expect(passwortPruefen('Bohnenkaffee', uhr)).toEqual({ urteil: 'richtig' });
	sperren();

	expect(imLog).toHaveBeenCalledOnce();
	expect(senden).toHaveBeenCalledOnce();
	const gemeldet = `${String(imLog.mock.lastCall)} ${String(senden.mock.lastCall?.[0].body)}`;
	expect(gemeldet).toMatch(/(Fünf falsche Eingaben.*){2}/s);
	expect(gemeldet).not.toMatch(/Kräutertee|Bohnenkaffee/);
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
