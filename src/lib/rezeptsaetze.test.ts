import { expect, test } from 'vite-plus/test';
import { herkunftssatz, startsatz, verhaeltnissatz } from './rezeptsaetze.ts';

test('das Display rundet auf halbe Schritte, und jede Herkunft hat einen Satz', () => {
	expect(verhaeltnissatz(2.3)).toBe('1:2,3. Am Display steht 1:2,5, das passt so.');
	expect(verhaeltnissatz(16 / 9)).toBe('1:1,8. Am Display steht 1:2, das passt so.');
	expect(verhaeltnissatz(2.249)).toBe('1:2,2. Am Display steht 1:2, das passt so.');
	expect(verhaeltnissatz(2)).toBe('1:2');

	expect(herkunftssatz('von-hand')).toBe('von Hand');
	expect(herkunftssatz('von-hand-claude')).toBe('von Hand, durch Claude');
	expect(herkunftssatz('tipp')).toBe('Tipp');
	expect(herkunftssatz('tipp-claude')).toBe('Tipp von Claude');
	expect(herkunftssatz('neues-ziel')).toBe('neues Ziel nach dem Duell');

	expect(startsatz({ art: 'eigenes-milchgetraenk', getraenk: 'latte' })).toBe(
		'Start wie dein Latte'
	);
	expect(startsatz({ art: 'andere-person', name: 'Helena' })).toBe('Start wie bei Helena');
	expect(startsatz({ art: 'startvorschlag' })).toBe('Start nach Claudes Vorschlag');
	expect(startsatz({ art: 'tabelle' })).toBe('Startwerte nach Röstgrad');
});
