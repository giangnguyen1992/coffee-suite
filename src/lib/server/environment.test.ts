import { afterEach, expect, test, vi } from 'vite-plus/test';
import {
	cookieSchluesselLesen,
	fellowAdresseLesen,
	fellowErlauben,
	haushaltspasswortLesen,
	mcpSchluesselLesen,
	sentryDsnLesen
} from './environment';

afterEach(() => vi.unstubAllEnvs());

test('fehlt ein Geheimnis oder taugt es nichts, nennt der Fehler nur seinen Namen', () => {
	const zuKurz = 'k7Qz-kein-ganzer-Schluessel-31Z';
	expect(zuKurz).toHaveLength(31);

	for (const leer of [undefined, '']) {
		vi.stubEnv('HAUSHALTSPASSWORT', leer);
		vi.stubEnv('COOKIE_SCHLUESSEL', leer);
		expect(haushaltspasswortLesen).toThrow('HAUSHALTSPASSWORT');
		expect(cookieSchluesselLesen).toThrow('COOKIE_SCHLUESSEL');
		vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
		vi.stubEnv('MCP_SCHLUESSEL', leer);
		expect(mcpSchluesselLesen).toThrow('MCP_SCHLUESSEL');
	}

	vi.stubEnv('COOKIE_SCHLUESSEL', zuKurz);
	expect(cookieSchluesselLesen).toThrow('COOKIE_SCHLUESSEL');
	expect(cookieSchluesselLesen).not.toThrow(zuKurz);

	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffe');
	expect(haushaltspasswortLesen).toThrow('HAUSHALTSPASSWORT');
	expect(haushaltspasswortLesen).not.toThrow('Bohnenkaffe');

	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	vi.stubEnv('COOKIE_SCHLUESSEL', `${zuKurz}!`);
	expect(haushaltspasswortLesen()).toBe('Bohnenkaffee');
	expect(cookieSchluesselLesen()).toBe(`${zuKurz}!`);

	const ausOpenssl = 'q0/7Zr+PpXn2sVY5uTgKJ9d1mWc8LhEoRb3iAfQxNe4=';
	const untauglich = [
		zuKurz,
		'mit Leerzeichen kommt er niemals an',
		'mit-Umlaut-kommt-er-nie-richtig-än',
		`${ausOpenssl}\n`,
		`=${ausOpenssl}`
	];
	for (const wert of untauglich) {
		vi.stubEnv('MCP_SCHLUESSEL', wert);
		expect(mcpSchluesselLesen, wert).toThrow('MCP_SCHLUESSEL');
		expect(mcpSchluesselLesen, wert).not.toThrow(wert);
	}

	vi.stubEnv('MCP_SCHLUESSEL', ausOpenssl);
	expect(mcpSchluesselLesen()).toBe(ausOpenssl);
	vi.stubEnv('HAUSHALTSPASSWORT', ausOpenssl);
	expect(mcpSchluesselLesen).toThrow('MCP_SCHLUESSEL');
	expect(mcpSchluesselLesen).not.toThrow(ausOpenssl);
});

test('der Ort entscheidet über die Fellow, und lokal gibt es höchstens die simulierte', () => {
	const echte = 'https://l8qtmnc692.execute-api.us-west-2.amazonaws.com';
	const simulierte = 'http://localhost:20512';

	vi.stubEnv('BOHNZO_ORT', undefined);
	vi.stubEnv('FELLOW_HOST', undefined);
	expect(fellowErlauben).not.toThrow();
	expect(fellowAdresseLesen()).toBeNull();
	for (const host of [simulierte, 'http://127.0.0.1:65535']) {
		vi.stubEnv('FELLOW_HOST', host);
		expect(fellowErlauben).not.toThrow();
		expect(fellowAdresseLesen()).toBe(host);
	}
	for (const host of [
		'',
		echte,
		'http://fellow.example:20512',
		'http://localhost.example:20512',
		'http://localhost:20512@fellow.example:80',
		'https://localhost:20512',
		'http://localhost',
		'http://localhost:0',
		'http://localhost:65536',
		`${simulierte}/v1`,
		`${simulierte}\n`
	]) {
		vi.stubEnv('FELLOW_HOST', host);
		expect(fellowErlauben, host).toThrow('FELLOW_HOST');
		expect(fellowAdresseLesen, host).toThrow('FELLOW_HOST');
	}

	vi.stubEnv('BOHNZO_ORT', 'server');
	for (const host of ['', simulierte]) {
		vi.stubEnv('FELLOW_HOST', host);
		expect(fellowErlauben).toThrow(/FELLOW_HOST.*BOHNZO_ORT/);
		expect(fellowErlauben).not.toThrow(simulierte);
		expect(fellowAdresseLesen).toThrow(/FELLOW_HOST.*BOHNZO_ORT/);
	}
	vi.stubEnv('FELLOW_HOST', undefined);
	expect(fellowErlauben).not.toThrow();
	expect(fellowAdresseLesen()).toBe(echte);

	for (const ort of ['Server', '', 'lokal']) {
		vi.stubEnv('BOHNZO_ORT', ort);
		expect(fellowErlauben, ort).toThrow('BOHNZO_ORT');
		expect(fellowAdresseLesen, ort).toThrow('BOHNZO_ORT');
	}
});

test('eine SENTRY_DSN ist eine oder fehlt', () => {
	const dsn = 'https://d8f9e1a597f811f841a68d9712a7064f@o45116.ingest.de.sentry.io/45116255';
	vi.stubEnv('SENTRY_DSN', undefined);
	expect(sentryDsnLesen()).toBeUndefined();
	vi.stubEnv('SENTRY_DSN', dsn);
	expect(sentryDsnLesen()).toBe(dsn);
	for (const keine of [
		'',
		'ja',
		'https://o45116.ingest.de.sentry.io/45116255',
		`${dsn}x`,
		`${dsn} `
	]) {
		vi.stubEnv('SENTRY_DSN', keine);
		expect(sentryDsnLesen, keine).toThrow('SENTRY_DSN ist gesetzt, aber keine DSN');
	}
});
