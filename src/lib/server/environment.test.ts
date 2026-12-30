import { afterEach, expect, test, vi } from 'vite-plus/test';
import {
	allowFellow,
	readCookieKey,
	readFellowAddress,
	readHouseholdPassword,
	readMcpKey,
	readSentryDsn
} from './environment';

afterEach(() => vi.unstubAllEnvs());

test('if a secret is missing or unusable, the error only names it', () => {
	const tooShort = 'k7Qz-kein-ganzer-Schluessel-31Z';
	expect(tooShort).toHaveLength(31);

	for (const empty of [undefined, '']) {
		vi.stubEnv('HAUSHALTSPASSWORT', empty);
		vi.stubEnv('COOKIE_SCHLUESSEL', empty);
		expect(readHouseholdPassword).toThrow('HAUSHALTSPASSWORT');
		expect(readCookieKey).toThrow('COOKIE_SCHLUESSEL');
		vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
		vi.stubEnv('MCP_SCHLUESSEL', empty);
		expect(readMcpKey).toThrow('MCP_SCHLUESSEL');
	}

	vi.stubEnv('COOKIE_SCHLUESSEL', tooShort);
	expect(readCookieKey).toThrow('COOKIE_SCHLUESSEL');
	expect(readCookieKey).not.toThrow(tooShort);

	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffe');
	expect(readHouseholdPassword).toThrow('HAUSHALTSPASSWORT');
	expect(readHouseholdPassword).not.toThrow('Bohnenkaffe');

	vi.stubEnv('HAUSHALTSPASSWORT', 'Bohnenkaffee');
	vi.stubEnv('COOKIE_SCHLUESSEL', `${tooShort}!`);
	expect(readHouseholdPassword()).toBe('Bohnenkaffee');
	expect(readCookieKey()).toBe(`${tooShort}!`);

	const fromOpenssl = 'q0/7Zr+PpXn2sVY5uTgKJ9d1mWc8LhEoRb3iAfQxNe4=';
	const unusable = [
		tooShort,
		'mit Leerzeichen kommt er niemals an',
		'mit-Umlaut-kommt-er-nie-richtig-än',
		`${fromOpenssl}\n`,
		`=${fromOpenssl}`
	];
	for (const value of unusable) {
		vi.stubEnv('MCP_SCHLUESSEL', value);
		expect(readMcpKey, value).toThrow('MCP_SCHLUESSEL');
		expect(readMcpKey, value).not.toThrow(value);
	}

	vi.stubEnv('MCP_SCHLUESSEL', fromOpenssl);
	expect(readMcpKey()).toBe(fromOpenssl);
	vi.stubEnv('HAUSHALTSPASSWORT', fromOpenssl);
	expect(readMcpKey).toThrow('MCP_SCHLUESSEL');
	expect(readMcpKey).not.toThrow(fromOpenssl);
});

test('the location decides on the Fellow, and locally there is at most the simulated one', () => {
	const real = 'https://l8qtmnc692.execute-api.us-west-2.amazonaws.com';
	const simulated = 'http://localhost:20512';

	vi.stubEnv('BOHNZO_ORT', undefined);
	vi.stubEnv('FELLOW_HOST', undefined);
	expect(allowFellow).not.toThrow();
	expect(readFellowAddress()).toBeNull();
	for (const host of [simulated, 'http://127.0.0.1:65535']) {
		vi.stubEnv('FELLOW_HOST', host);
		expect(allowFellow).not.toThrow();
		expect(readFellowAddress()).toBe(host);
	}
	for (const host of [
		'',
		real,
		'http://fellow.example:20512',
		'http://localhost.example:20512',
		'http://localhost:20512@fellow.example:80',
		'https://localhost:20512',
		'http://localhost',
		'http://localhost:0',
		'http://localhost:65536',
		`${simulated}/v1`,
		`${simulated}\n`
	]) {
		vi.stubEnv('FELLOW_HOST', host);
		expect(allowFellow, host).toThrow('FELLOW_HOST');
		expect(readFellowAddress, host).toThrow('FELLOW_HOST');
	}

	vi.stubEnv('BOHNZO_ORT', 'server');
	for (const host of ['', simulated]) {
		vi.stubEnv('FELLOW_HOST', host);
		expect(allowFellow).toThrow(/FELLOW_HOST.*BOHNZO_ORT/);
		expect(allowFellow).not.toThrow(simulated);
		expect(readFellowAddress).toThrow(/FELLOW_HOST.*BOHNZO_ORT/);
	}
	vi.stubEnv('FELLOW_HOST', undefined);
	expect(allowFellow).not.toThrow();
	expect(readFellowAddress()).toBe(real);

	for (const location of ['Server', '', 'lokal']) {
		vi.stubEnv('BOHNZO_ORT', location);
		expect(allowFellow, location).toThrow('BOHNZO_ORT');
		expect(readFellowAddress, location).toThrow('BOHNZO_ORT');
	}
});

test('a SENTRY_DSN is a DSN or missing', () => {
	const dsn = 'https://d8f9e1a597f811f841a68d9712a7064f@o45116.ingest.de.sentry.io/45116255';
	vi.stubEnv('SENTRY_DSN', undefined);
	expect(readSentryDsn()).toBeUndefined();
	vi.stubEnv('SENTRY_DSN', dsn);
	expect(readSentryDsn()).toBe(dsn);
	for (const invalid of [
		'',
		'ja',
		'https://o45116.ingest.de.sentry.io/45116255',
		`${dsn}x`,
		`${dsn} `
	]) {
		vi.stubEnv('SENTRY_DSN', invalid);
		expect(readSentryDsn, invalid).toThrow('SENTRY_DSN is set but is not a DSN');
	}
});
