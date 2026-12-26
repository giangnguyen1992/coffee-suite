import { expect, test } from 'vite-plus/test';
import { erdteilVon } from './einfaerbung.ts';

test.each([
	[['ET'], 'Afrika'],
	[['BR', 'CO', 'GT'], 'Amerika'],
	[['IN', 'ID'], 'Asien und Pazifik'],
	[['BR', 'ET'], null],
	[[], null],
	[['US'], null],
	[['US', 'BR'], null],
	...['mittelamerika', 'suedamerika', 'afrika', 'asien-pazifik'].flatMap(
		(grossregion): [string[], null][] => [
			[[grossregion], null],
			[[grossregion, 'ET'], null],
			[['BR', grossregion], null]
		]
	)
])(
	'einen Erdteil hat eine Bohne nur, wenn alle Einträge ihrer Herkunft denselben haben: %j',
	(herkunft, erdteil) => {
		expect(erdteilVon(herkunft)).toBe(erdteil);
	}
);
