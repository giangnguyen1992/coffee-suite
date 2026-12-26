import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import { naechsteVersion, rezeptversionen } from './index';
import { mitTipps, spaeter } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type MitTipps = ReturnType<typeof mitTipps>;

const dran = ({ wahl }: MitTipps, jetzt = spaeter()) => {
	const { rezeptversion, grund } = naechsteVersion(wahl, jetzt) ?? {};
	return { id: rezeptversion?.id, grund };
};

test('dran ist die von Hand gewählte, und Claudes Tipp nie von selbst', () => {
	const giang = mitTipps();
	giang.regeln(-1, null);
	expect(dran(giang)).toEqual({ id: giang.alte, grund: 'beste' });

	giang.vonClaude({ temperatur: 90 });
	expect(dran(giang)).toEqual({ id: giang.alte, grund: 'beste' });

	const erste = rezeptversionen(giang.wahl).at(-1)?.id ?? 0;
	giang.waehlen(erste);
	expect(dran(giang)).toEqual({ id: erste, grund: 'gewaehlt' });
});
