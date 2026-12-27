import { expect, test } from 'vite-plus/test';
import {
	mengensatz,
	naechstessatz,
	stehtsatz,
	tippsatz,
	unterschied,
	type Vergleichswerte
} from './tippsaetze.ts';

const BESTE: Vergleichswerte = {
	dosis: 18,
	verhaeltnis: 2,
	ertrag: 36,
	temperatur: 93,
	druckverlauf: { vorbruehen: null, stufen: [{ druck: 9, dauer: 25 }], abfall: null },
	mahlgrad: 16
};
const FLACHER = { ...BESTE.druckverlauf, stufen: [{ druck: 6, dauer: 25 }] };

test('jedes Kennwort ergibt seinen Satz, und eine andere Dosis heißt nur Dosis', () => {
	const inMilchUndPur = (grund: Parameters<typeof tippsatz>[0]) =>
		(['milchgetraenk', 'espresso'] as const).map((getraenk) => tippsatz(grund, getraenk));
	expect(inMilchUndPur('zu-schwach')).toEqual(['Er ging in der Milch unter.', 'Er war wässrig.']);
	expect(inMilchUndPur('zu-kraeftig')).toEqual([
		'Er hat die Milch erschlagen.',
		'Er war zu kräftig.'
	]);
	expect(inMilchUndPur('sauer')).toEqual(['Er war spitz und säuerlich.', 'Er war sauer.']);
	expect(inMilchUndPur('bitter')).toEqual(['Er war herb und bitter.', 'Er war bitter.']);
	expect(
		(['uebers-ziel', 'richtung-stimmt', 'grenze', 'anderer-wert'] as const).map(
			(grund) => inMilchUndPur(grund)[0]
		)
	).toEqual([
		'Das war zu viel auf einmal, jetzt der halbe Schritt.',
		'Die Richtung hat gerade gestimmt.',
		'In die andere Richtung geht es an der Maschine nicht weiter.',
		'Die andere Richtung hat nichts gebracht.'
	]);
	expect((['passt-so', 'ohne-sieg'] as const).map(stehtsatz)).toEqual([
		'Du hast nichts auszusetzen.',
		'Drei Versuche ohne Sieg, besser wird es wohl nicht.'
	]);
	expect(
		(
			[
				['groeber-mahlen', 'zu-wenig'],
				['feiner-mahlen', 'zu-viel'],
				['maschine-pruefen', 'zu-viel'],
				['menge-passt-nicht', 'zu-wenig'],
				['menge-passt-nicht', 'zu-viel']
			] as const
		).map(([grund, menge]) => mengensatz({ grund, menge }))
	).toEqual([
		'Zu wenig und zu langsam: Mahl gröber.',
		'Zu viel und zu schnell: Mahl feiner.',
		'Prüf Mengenstopp und Kalibrierung der Maschine.',
		'In der Tasse war zu wenig.',
		'In der Tasse war zu viel.'
	]);
	expect(
		(
			[
				'vergleich-alt',
				'neue-packung',
				'nicht-eingemahlen',
				'mitgerueckt',
				'kein-vergleich',
				'nochmal'
			] as const
		).map(naechstessatz)
	).toEqual([
		'Der letzte ist über eine Woche her.',
		'Die Packung ist neu.',
		'Die Packung ist neu.',
		'Die Mühle steht jetzt anders.',
		'Das neue Ziel braucht einen Shot zum Vergleichen.',
		'Der Neue kommt nochmal dran'
	]);

	const anders = (neue: Partial<Vergleichswerte>) => unterschied(BESTE, { ...BESTE, ...neue });
	expect(anders({ verhaeltnis: 32 / 18, ertrag: 32 })).toBe('4\u00a0g weniger in die Tasse');
	expect(anders({ dosis: 17.5, ertrag: 35 })).toBe('0,5\u00a0g weniger Kaffee');
	expect(
		anders({
			dosis: 19,
			verhaeltnis: 40 / 19,
			ertrag: 40,
			temperatur: 95,
			druckverlauf: FLACHER,
			mahlgrad: 17
		})
	).toBe(
		'1\u00a0g mehr Kaffee, 4\u00a0g mehr in die Tasse, 2\u00a0°C heißer, anderer Druck, Mühle auf 17 statt 16'
	);
	expect(anders({ temperatur: 91, mahlgrad: null })).toBe('2\u00a0°C kühler');
	expect(anders({})).toBe('');
});
