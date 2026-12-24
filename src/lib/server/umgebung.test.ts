import { afterEach, expect, test, vi } from 'vite-plus/test';
import { cookieSchluesselLesen, haushaltspasswortLesen, mcpSchluesselLesen } from './umgebung';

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
