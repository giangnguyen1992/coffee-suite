import { expect, test } from 'vite-plus/test';
import { stellenWaehlen } from './auswahl';
import { GRENZWERTE } from './messpunkte';

test('die Angabe wählt Stellen nach einem Teil ihres Namens, ohne Angabe sind es alle', () => {
	const gewaehlt = stellenWaehlen(GRENZWERTE, ['verschieben', 'DER']).map(({ name, stellen }) => ({
		name,
		stellen: stellen.map(({ gemessenAn }) => gemessenAn)
	}));
	expect(gewaehlt).toEqual([
		{ name: 'Bilder pro Sekunde', stellen: ['Verschieben der Weltkarte'] },
		{ name: 'Ruckler', stellen: ['Verschieben der Weltkarte'] }
	]);
	expect(stellenWaehlen(GRENZWERTE, ['start:'])).toEqual([GRENZWERTE[0]]);
	expect(stellenWaehlen(GRENZWERTE, [])).toEqual(GRENZWERTE);

	const alleNamen = GRENZWERTE.flatMap(({ name, stellen }) =>
		stellen.map(({ gemessenAn }) => `${name}: ${gemessenAn}`)
	).join('\n');
	for (const angabe of ['gibt-es-nicht', '', '  ']) {
		expect(() => stellenWaehlen(GRENZWERTE, [angabe])).toThrow(alleNamen);
	}
});
