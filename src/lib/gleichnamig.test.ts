import { expect, test } from 'vite-plus/test';
import { istGleichnamig } from './gleichnamig';

test('gleichnamig ist eine Bohne nur mit einer anderen, die genau so heißt', () => {
	const bohnen = [
		{ id: 1, name: 'Nordlicht' },
		{ id: 2, name: 'Nordlicht' },
		{ id: 3, name: 'Kiruna' },
		{ id: 4, name: 'Nordlicht Dunkel' }
	];
	const gleichnamige = bohnen.filter((eine) => istGleichnamig(eine, bohnen));
	expect(gleichnamige.map(({ id }) => id)).toEqual([1, 2]);
	expect(istGleichnamig({ id: 5, name: 'Kiruna' }, bohnen)).toBe(true);
	expect(istGleichnamig({ id: 5, name: 'Leuchtturm' }, bohnen)).toBe(false);
});
