import { afterEach, expect, test, vi } from 'vite-plus/test';
import { cookieSchluesselLesen, haushaltspasswortLesen } from './umgebung';

afterEach(() => vi.unstubAllEnvs());

test('fehlt ein Geheimnis, ist es leer oder zu kurz, nennt der Fehler nur seinen Namen', () => {
	const zuKurz = 'k7Qz-kein-ganzer-Schluessel-31Z';
	expect(zuKurz).toHaveLength(31);

	for (const leer of [undefined, '']) {
		vi.stubEnv('HAUSHALTSPASSWORT', leer);
		vi.stubEnv('COOKIE_SCHLUESSEL', leer);
		expect(haushaltspasswortLesen).toThrow('HAUSHALTSPASSWORT');
		expect(cookieSchluesselLesen).toThrow('COOKIE_SCHLUESSEL');
	}

	vi.stubEnv('COOKIE_SCHLUESSEL', zuKurz);
	expect(cookieSchluesselLesen).toThrow('COOKIE_SCHLUESSEL');
	expect(cookieSchluesselLesen).not.toThrow(zuKurz);

	vi.stubEnv('HAUSHALTSPASSWORT', 'x');
	vi.stubEnv('COOKIE_SCHLUESSEL', `${zuKurz}!`);
	expect(haushaltspasswortLesen()).toBe('x');
	expect(cookieSchluesselLesen()).toBe(`${zuKurz}!`);
});
