import { expect, test } from 'vite-plus/test';
import { ortssatz } from './geschmackssaetze.ts';

const FRUEHERE = [
	{ bohne: 'Flaschenpost', stelle: { fruchtig: 0.7, kraeftig: 0.36 } },
	{ bohne: 'Leuchtturm', stelle: { fruchtig: 0.86, kraeftig: 0.26 } }
];

test.each([
	[0.5, 0.5, 'genau dazwischen'],
	[0.42, 0.58, 'genau dazwischen'],
	[0.4, 0.5, 'eher schokoladig'],
	[0.2, 0.75, 'schokoladig, kräftig'],
	[0.05, 0.95, 'sehr schokoladig, sehr kräftig'],
	[0.5, 0.1, 'sehr mild'],
	[0.9, 0.7, 'sehr fruchtig, eher kräftig'],
	[0.76, 0.2, 'fruchtig, mild, neben Leuchtturm'],
	[0.75, 0.4, 'fruchtig, eher mild, neben Flaschenpost'],
	[0.7, 0.53, 'eher fruchtig, neben Flaschenpost'],
	[0.7, 0.56, 'eher fruchtig']
])('die Stelle %d schokoladig bis fruchtig, %d mild bis kräftig heißt „%s“', (x, y, worte) => {
	expect(ortssatz({ fruchtig: x, kraeftig: y }, FRUEHERE)).toBe(worte);
});
