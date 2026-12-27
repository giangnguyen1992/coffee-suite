import { z } from 'zod';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import { geschmackskarte } from './zeugnis';

const EINE_ZEILE = /^[^\n\v\f\r\u0085\u2028\u2029]*$/;
const WEITERER_SATZ = /[.!?…][\p{Pi}\p{Pf}\p{Pe}"']*\s+\S/u;
const zeile = (hoechstens: number) =>
	z
		.string()
		.trim()
		.min(1, 'Hier fehlt der Text.')
		.max(hoechstens, `Höchstens ${hoechstens} Zeichen.`)
		.regex(EINE_ZEILE, 'Kein Zeilenumbruch.');
const satz = zeile(300).refine(
	(text) => !WEITERER_SATZ.test(text),
	'Jeder Eintrag ist genau ein Satz. Teil ihn auf, und schreib Abkürzungen wie „z. B.“ und Daten wie „am 3. Mai“ aus. Lass „…“ mitten im Satz weg.'
);

export const steckbriefSchema = z.object({
	ueberschrift: zeile(80),
	saetze: z.array(satz).min(1, 'Nenn mindestens einen Satz.').max(10, 'Höchstens zehn Sätze.')
});

const gespeicherter = z.object({
	ueberschrift: z.string(),
	saetze: z.string().transform((text) => text.split('\n')),
	zahlDerBohnen: z.number(),
	geschriebenAm: zeitpunktAusText,
	neuereZeugnisse: z.number()
});

export type Steckbrief = z.infer<typeof gespeicherter>;

export function steckbriefLesen(kuerzel: string): Steckbrief | null {
	const gelesener = datenbank()
		.prepare(
			`SELECT ueberschrift, text AS saetze, zahl_der_bohnen AS zahlDerBohnen,
				geschrieben_am AS geschriebenAm, (
					SELECT count(*) FROM zeugnis
					WHERE person_id = person.id AND geaendert_am > geschrieben_am
						AND coalesce(schokoladig_fruchtig, kaufurteil) IS NOT NULL
				) AS neuereZeugnisse
			FROM steckbrief JOIN person ON person.id = person_id
			WHERE kuerzel = ?`
		)
		.get(kuerzel);
	return gelesener ? gespeicherter.parse(gelesener) : null;
}

export function steckbriefSpeichern({
	kuerzel,
	jetzt,
	...eingabe
}: z.input<typeof steckbriefSchema> & { kuerzel: string; jetzt: Date }):
	| 'gespeichert'
	| 'ohne-bohnen' {
	const { ueberschrift, saetze } = steckbriefSchema.parse(eingabe);
	return datenbank()
		.transaction(() => {
			const zahl = geschmackskarte({ kuerzel }).length;
			if (zahl === 0) return 'ohne-bohnen';
			datenbank()
				.prepare(
					`INSERT INTO steckbrief (person_id, ueberschrift, text, zahl_der_bohnen, geschrieben_am)
					SELECT id, @ueberschrift, @text, @zahl, @am FROM person WHERE kuerzel = @kuerzel
					ON CONFLICT DO UPDATE SET ueberschrift = excluded.ueberschrift, text = excluded.text,
						zahl_der_bohnen = excluded.zahl_der_bohnen, geschrieben_am = excluded.geschrieben_am`
				)
				.run({ kuerzel, ueberschrift, text: saetze.join('\n'), zahl, am: jetzt.toISOString() });
			return 'gespeichert';
		})
		.immediate();
}
