import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { datenbankStarten } from '#lib/server/datenbank/index.ts';
import { datenbankSchliessen } from '#lib/server/datenbank/vorbereitung.ts';
import { figurWaehlen, ueberblick } from '#lib/server/rezeptbuch/index.ts';
import { shotBegonnen, stand } from '#lib/server/theke/index.ts';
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

test('das Laden beendet den laufenden Shot, auch wenn das Küchengerät ihn weiter meldet', () => {
	const jetzt = new Date('2026-01-05T08:12:00+01:00');
	const melden = () => shotBegonnen({ shotId: 'laufender', tropfenVor: 0, jetzt });
	melden();
	const scheitern = () => {
		throw new Error('Kein Milchtropfen da');
	};
	expect(() => leerenUndFuellen(scheitern)).toThrow('Kein Milchtropfen da');
	expect(stand(jetzt).shot).not.toBeNull();

	leerenUndFuellen(() => {});
	expect(stand(jetzt).shot).toBeNull();
	melden();
	expect(stand(jetzt).shot).toBeNull();
});
