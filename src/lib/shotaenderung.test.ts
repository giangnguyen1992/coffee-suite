import { expect, test } from 'vite-plus/test';
import type { Naechstengrund } from '#lib/server/nachfrage.ts';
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
const KOMMT = (nummer: number, grund: Naechstengrund) => ({
	rezeptversionId: 10 + nummer,
	nummer,
	grund
});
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
		[
			{ alsNaechstes: { vorher: null, nachher: KOMMT(5, 'nochmal') } },
			'Dadurch kommt Version 5 nochmal dran.'
		],
		[
			{
				alsNaechstes: { vorher: null, nachher: KOMMT(5, 'nochmal') },
				beste: VERSION_4,
				duellEntschieden: WEG
			},
			'Dadurch ist Version 4 wieder die beste, kommt Version 5 nochmal dran und zählt das Duell nicht mehr.'
		],
		[{ alsNaechstes: { vorher: KOMMT(5, 'nochmal'), nachher: null } }, null],
		[{ alsNaechstes: { vorher: null, nachher: KOMMT(4, 'neue-packung') } }, null],
		[{ vergleichsShotId: { vorher: 'a', nachher: 'b' } }, null],
		[{}, null]
	];
	for (const [geaendertes, satz] of faelle) {
		expect(folgensatz({ ...NICHTS, ...geaendertes })).toBe(satz);
	}
});
