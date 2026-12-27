import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import type { Figur } from '#lib/figuren.ts';
import { datenbank, datenbankStarten } from '../datenbank';
import { figurWaehlen, ueberblick } from './index';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

const mitFiguren = (giang: Figur | null, helena: Figur | null) => [
	{ kuerzel: 'G', name: 'Giang', figur: giang, bestellungen: [], duelle: [], reglerfragen: [] },
	{ kuerzel: 'H', name: 'Helena', figur: helena, bestellungen: [], duelle: [], reglerfragen: [] }
];

test('eine Figur gehört höchstens einer Person und wird beim Wechsel wieder frei', () => {
	expect(ueberblick()).toEqual(mitFiguren(null, null));

	expect(figurWaehlen('H', 'keks')).toBe('gewaehlt');
	expect(ueberblick()).toEqual(mitFiguren(null, 'keks'));

	expect(figurWaehlen('G', 'keks')).toBe('vergeben');
	expect(ueberblick()).toEqual(mitFiguren(null, 'keks'));

	expect(figurWaehlen('G', 'bohne')).toBe('gewaehlt');
	expect(figurWaehlen('G', 'keks')).toBe('vergeben');
	expect(figurWaehlen('G', 'bohne')).toBe('gewaehlt');
	expect(ueberblick()).toEqual(mitFiguren('bohne', 'keks'));

	expect(figurWaehlen('H', 'tasse')).toBe('gewaehlt');
	expect(figurWaehlen('G', 'keks')).toBe('gewaehlt');
	expect(ueberblick()).toEqual(mitFiguren('keks', 'tasse'));

	expect(() => figurWaehlen('G', 'drache' as Figur)).toThrow('Invalid option');
	expect(() => figurWaehlen('X', 'mokka')).toThrow('X');
	expect(() => figurWaehlen('X', 'keks')).toThrow('X');
	expect(ueberblick()).toEqual(mitFiguren('keks', 'tasse'));
});
