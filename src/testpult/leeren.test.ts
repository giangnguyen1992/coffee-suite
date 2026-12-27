import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { datenbankStarten } from '#lib/server/datenbank/index.ts';
import { datenbankSchliessen } from '#lib/server/datenbank/vorbereitung.ts';
import { figurWaehlen, ueberblick } from '#lib/server/rezeptbuch/index.ts';
import { leerenUndFuellen } from './leeren';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => {
	datenbankSchliessen();
	vi.unstubAllEnvs();
});

test('auf dem Server leert und füllt das Testpult nichts', () => {
	figurWaehlen('G', 'bohne');
	const vorher = ueberblick();
	const fuellen = vi.fn();

	vi.stubEnv('BOHNZO_ORT', 'server');
	expect(() => leerenUndFuellen(fuellen)).toThrow('BOHNZO_ORT');
	expect(fuellen).not.toHaveBeenCalled();
	expect(ueberblick()).toEqual(vorher);
});
