import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vite-plus/test';
import { z } from 'zod';
import { erkennen } from './erkennung.ts';
import { leser } from './protokoll.ts';

const kurveSchema = z.object({
	zielmenge: z.number().positive(),
	punkte: z.array(z.tuple([z.number(), z.number()]).rest(z.unknown())),
	erwartet: z.array(z.looseObject({ art: z.enum(['laeuft', 'fertig', 'weiter', 'keinShot']) })),
	roh: z.array(z.tuple([z.number(), z.string()])).optional()
});

const ZERSCHNITTEN = 7;

const ordner = new URL('kurven/', import.meta.url);
const kurven = readdirSync(ordner)
	.filter((datei) => datei.endsWith('.json'))
	.map((datei) => ({
		name: datei.replace('.json', ''),
		inhalt: JSON.parse(readFileSync(new URL(datei, ordner), 'utf8')) as { roh?: unknown }
	}));

test.each(kurven)('$name', ({ inhalt }) => {
	const { punkte, zielmenge, erwartet } = kurveSchema.parse(inhalt);
	const kurve = punkte.map(([ms, gramm]) => [ms, gramm] as const);
	expect(erkennen(kurve, zielmenge)).toMatchObject(erwartet);
});

const mitRohdaten = kurven.filter(({ inhalt }) => inhalt.roh);

test.each(mitRohdaten)('Rohdaten von $name ergeben die Gewichte der Kurve', ({ inhalt }) => {
	const { punkte, roh = [] } = kurveSchema.parse(inhalt);
	const nachrichten = roh.map(([ms, hex]) => ({ ms, bytes: bytesLesen(hex) }));
	const lesen = leser();
	expect(nachrichten.flatMap(({ ms, bytes }) => lesen(bytes).map((gramm) => [ms, gramm]))).toEqual(
		punkte.map(([ms, gramm]) => [ms, gramm])
	);

	const alles = Uint8Array.from(nachrichten.flatMap(({ bytes }) => [...bytes]));
	const gewichte = punkte.map(([, gramm]) => gramm);
	expect(leser()(alles)).toEqual(gewichte);

	const stueckweise = leser();
	const stuecke = Array.from({ length: Math.ceil(alles.length / ZERSCHNITTEN) }, (_, stelle) =>
		alles.subarray(stelle * ZERSCHNITTEN, (stelle + 1) * ZERSCHNITTEN)
	);
	expect(stuecke.flatMap(stueckweise)).toEqual(gewichte);
});

function bytesLesen(hex: string): Uint8Array {
	return Uint8Array.from(hex.split(' '), (byte) => parseInt(byte, 16));
}
