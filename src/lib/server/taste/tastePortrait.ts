import { z } from 'zod';
import { database } from '../database';
import { timestampFromText } from '../database/columns';
import { tasteMap } from './review';

const ONE_LINE = /^[^\n\v\f\r\u0085\u2028\u2029]*$/;
const FURTHER_SENTENCE = /[.!?…][\p{Pi}\p{Pf}\p{Pe}"']*\s+\S/u;
const line = (limit: number) =>
	z
		.string()
		.trim()
		.min(1, 'Hier fehlt der Text.')
		.max(limit, `Höchstens ${limit} Zeichen.`)
		.regex(ONE_LINE, 'Kein Zeilenumbruch.');
const sentence = line(300).refine(
	(text) => !FURTHER_SENTENCE.test(text),
	'Jeder Eintrag ist genau ein Satz. Teil ihn auf, und schreib Abkürzungen wie „z. B.“ und Daten wie „am 3. Mai“ aus. Lass „…“ mitten im Satz weg.'
);

export const tastePortraitSchema = z.object({
	headline: line(80),
	sentences: z
		.array(sentence)
		.min(1, 'Nenn mindestens einen Satz.')
		.max(10, 'Höchstens zehn Sätze.')
});

const storedPortrait = z.object({
	headline: z.string(),
	sentences: z.string().transform((text) => text.split('\n')),
	beanCount: z.number(),
	writtenAt: timestampFromText,
	newerReviews: z.number()
});

export type TastePortrait = z.infer<typeof storedPortrait>;

export function readTastePortrait(initial: string): TastePortrait | null {
	const stored = database()
		.prepare(
			`SELECT ueberschrift AS headline, text AS sentences, zahl_der_bohnen AS beanCount,
				geschrieben_am AS writtenAt, (
					SELECT count(*) FROM zeugnis
					WHERE person_id = person.id AND geaendert_am > geschrieben_am
						AND coalesce(schokoladig_fruchtig, kaufurteil) IS NOT NULL
				) AS newerReviews
			FROM steckbrief JOIN person ON person.id = person_id
			WHERE kuerzel = ?`
		)
		.get(initial);
	return stored ? storedPortrait.parse(stored) : null;
}

export function saveTastePortrait({
	initial,
	now,
	...input
}: z.input<typeof tastePortraitSchema> & { initial: string; now: Date }): 'saved' | 'no-beans' {
	const { headline, sentences } = tastePortraitSchema.parse(input);
	return database()
		.transaction(() => {
			const count = tasteMap({ initial }).length;
			if (count === 0) return 'no-beans';
			database()
				.prepare(
					`INSERT INTO steckbrief (person_id, ueberschrift, text, zahl_der_bohnen, geschrieben_am)
					SELECT id, @headline, @text, @count, @at FROM person WHERE kuerzel = @initial
					ON CONFLICT DO UPDATE SET ueberschrift = excluded.ueberschrift, text = excluded.text,
						zahl_der_bohnen = excluded.zahl_der_bohnen, geschrieben_am = excluded.geschrieben_am`
				)
				.run({ initial, headline, text: sentences.join('\n'), count, at: now.toISOString() });
			return 'saved';
		})
		.immediate();
}
