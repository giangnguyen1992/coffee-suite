import { expect, test } from 'vite-plus/test';
import type { Shotaenderung } from '#lib/server/rezeptbuch/index.ts';
import { folgensatz } from './shotaenderung.ts';

const NICHTS: Shotaenderung = {
	beste: null,
	alsNaechstes: null,
	vergleichsShotId: null,
	ueblicheLaufzeit: null,
	eingemahlen: null,
	vorschlagOffen: null,
	duellEntschieden: null
};
const WEG = { vorher: true, nachher: false };
const ZURUECK = { vorher: false, nachher: true };
const VERSION_4 = {
	vorher: { rezeptversionId: 15, nummer: 5 },
	nachher: { rezeptversionId: 14, nummer: 4 }
};
const VERSION_5 = { vorher: VERSION_4.nachher, nachher: VERSION_4.vorher };
const LAUFZEIT = { laufzeit: 28, ertrag: 36 };

test('ein Satz sagt, was sich durch die Änderung sonst noch geändert hat', () => {
	const faelle: [Partial<Shotaenderung>, string | null][] = [
		[{ beste: VERSION_4 }, 'Dadurch ist Version 4 wieder die beste.'],
		[{ beste: VERSION_5 }, 'Dadurch ist Version 5 wieder die beste.'],
		[{ eingemahlen: WEG }, 'Dadurch ist die Packung nicht mehr eingemahlen.'],
		[{ eingemahlen: ZURUECK }, 'Dadurch ist die Packung wieder eingemahlen.'],
		[{ vorschlagOffen: WEG }, 'Dadurch ist der Vorschlag zum Mahlgrad weg.'],
		[{ vorschlagOffen: ZURUECK }, 'Dadurch ist der Vorschlag zum Mahlgrad wieder da.'],
		[
			{ ueblicheLaufzeit: { vorher: null, nachher: { laufzeit: 28.5, ertrag: 36 } } },
			'Dadurch ist die übliche Laufzeit jetzt 28,5 s für 36 g.'
		],
		[
			{ ueblicheLaufzeit: { vorher: LAUFZEIT, nachher: null } },
			'Dadurch gibt es keine übliche Laufzeit mehr.'
		],
		[{ duellEntschieden: WEG }, 'Dadurch zählt das Duell nicht mehr.'],
		[{ duellEntschieden: ZURUECK }, null],
		[
			{ duellEntschieden: ZURUECK, beste: VERSION_5 },
			'Dadurch ist Version 5 wieder die beste und zählt das Duell wieder.'
		],
		[
			{
				duellEntschieden: WEG,
				ueblicheLaufzeit: { vorher: null, nachher: LAUFZEIT },
				beste: VERSION_4
			},
			'Dadurch ist Version 4 wieder die beste, ist die übliche Laufzeit jetzt 28 s für 36 g und zählt das Duell nicht mehr.'
		],
		[{ vergleichsShotId: { vorher: 'a', nachher: 'b' } }, null],
		[{}, null]
	];
	for (const [geaendertes, satz] of faelle) {
		expect(folgensatz({ ...NICHTS, ...geaendertes })).toBe(satz);
	}
});
