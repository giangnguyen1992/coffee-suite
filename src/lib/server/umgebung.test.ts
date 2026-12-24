import { afterEach, expect, test, vi } from 'vite-plus/test';
import {
	cookieSchluesselLesen,
	fellowErlauben,
	haushaltspasswortLesen,
	mcpSchluesselLesen,
	sentryDsnLesen
} from './umgebung';

afterEach(() => vi.unstubAllEnvs());

test('fehlt ein Geheimnis oder taugt es nichts, nennt der Fehler nur seinen Namen', () => {
	const zuKurz = 'k7Qz-kein-ganzer-Schluessel-31Z';
	expect(zuKurz).toHaveLength(31);

	for (const leer of [undefined, '']) {
		vi.stubEnv('HAUSHALTSPASSWORT', leer);
		vi.stubEnv('COOKIE_SCHLUESSEL', leer);
		expect(haushaltspasswortLesen).toThrow('HAUSHALTSPASSWORT');
		expect(cookieSchluesselLesen).toThrow('COOKIE_SCHLUESSEL');
		vi.stubEnv('HAUSHALTSPASSWORT', 'x');
		vi.stubEnv('MCP_SCHLUESSEL', leer);
		expect(mcpSchluesselLesen).toThrow('MCP_SCHLUESSEL');
	}

	vi.stubEnv('COOKIE_SCHLUESSEL', zuKurz);
	expect(cookieSchluesselLesen).toThrow('COOKIE_SCHLUESSEL');
	expect(cookieSchluesselLesen).not.toThrow(zuKurz);

	vi.stubEnv('HAUSHALTSPASSWORT', 'x');
	vi.stubEnv('COOKIE_SCHLUESSEL', `${zuKurz}!`);
	expect(haushaltspasswortLesen()).toBe('x');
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

test('auf dem Server gibt es keine simulierte Fellow, und eine SENTRY_DSN ist eine oder fehlt', () => {
	const simulierte = 'http://localhost:20512';

	vi.stubEnv('BOHNZO_ORT', undefined);
	for (const host of [undefined, '', simulierte]) {
		vi.stubEnv('FELLOW_HOST', host);
		expect(fellowErlauben).not.toThrow();
	}

	vi.stubEnv('BOHNZO_ORT', 'server');
	for (const host of ['', simulierte]) {
		vi.stubEnv('FELLOW_HOST', host);
		expect(fellowErlauben).toThrow(/FELLOW_HOST.*BOHNZO_ORT/);
		expect(fellowErlauben).not.toThrow(simulierte);
	}
	vi.stubEnv('FELLOW_HOST', undefined);
	expect(fellowErlauben).not.toThrow();

	for (const ort of ['Server', '', 'lokal']) {
		vi.stubEnv('BOHNZO_ORT', ort);
		expect(fellowErlauben, ort).toThrow('BOHNZO_ORT');
	}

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
