import type { Shotende } from '#lib/server/theke/index.ts';
import type { Ablehnungsgrund } from './wartende.svelte.ts';

export type Nichtgrund = Extract<Shotende, { ergebnis: 'fremd' | 'verworfen' }>;

export const ABLEHNUNGSSAETZE: Record<Ablehnungsgrund, string> = {
	ungueltig: 'Mit den Angaben stimmt etwas nicht, der Server nimmt sie nicht an.',
	'ohne-bestellung': 'Die Bestellung dazu gibt es nicht mehr.',
	abgeloest: 'Da war schon das nächste Getränk dran.',
	fremd: 'An der Maschine lief ein anderes Rezept.'
};

export function warum(grund: Nichtgrund): string {
	if (grund.ergebnis === 'verworfen') return 'Die Bestellung dazu gibt es nicht mehr.';
	const ende = 'Die Bestellung ist beendet.';
	if (grund.grund === 'andere-version') {
		return `An der Maschine läuft eine andere Version von „${grund.eigenes}“. ${ende}`;
	}
	const istUnterscheidbar = grund.name !== null && grund.name !== grund.eigenes;
	const anderes = istUnterscheidbar ? `„${grund.name}“` : 'ein anderes Profil';
	return `An der Maschine läuft ${anderes} statt „${grund.eigenes}“. ${ende}`;
}
