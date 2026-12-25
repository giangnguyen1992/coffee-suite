import { GETRAENKE } from '#lib/getraenke.ts';
import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';
import type { Shotende } from '#lib/server/theke/index.ts';

export type Nichtgrund = Extract<Shotende, { ergebnis: 'fremd' | 'verworfen' }>;
type Bestellte = { kuerzel: string; getraenk: Getraenk };

export function warum(grund: Nichtgrund, { kuerzel, getraenk }: Bestellte): string {
	if (grund.ergebnis === 'verworfen') return 'Die Bestellung dazu gibt es nicht mehr.';
	const eigenes = `${kuerzel} ${GETRAENKE[getraenk]}`;
	const ende = 'Die Bestellung ist beendet.';
	if (grund.grund === 'andere-version') {
		return `An der Maschine läuft eine andere Version von „${eigenes}“. ${ende}`;
	}
	const istUnterscheidbar = grund.name !== null && grund.name !== eigenes;
	const anderes = istUnterscheidbar ? `„${grund.name}“` : 'ein anderes Profil';
	return `An der Maschine läuft ${anderes} statt „${eigenes}“. ${ende}`;
}
