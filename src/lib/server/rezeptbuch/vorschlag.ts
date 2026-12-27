import { z } from 'zod';
import { datenbank } from '../datenbank';
import { ohneMarke } from './shot';

const angaben = z.object({ id: z.number(), striche: z.number() });

const vorschlaege = z.discriminatedUnion('herkunft', [
	angaben.extend({
		herkunft: z.literal('app'),
		begruendung: z.enum(['zu-schnell', 'zu-langsam']),
		shotId: z.string()
	}),
	angaben.extend({
		herkunft: z.literal('claude'),
		begruendung: z.string(),
		shotId: z.null()
	})
]);

export type Vorschlag = z.infer<typeof vorschlaege>;
export type Appvorschlag = Extract<Vorschlag, { herkunft: 'app' }>;

type Neuer = { packungId: number; striche: number; jetzt: Date } & (
	| Pick<Appvorschlag, 'herkunft' | 'begruendung' | 'shotId'>
	| { herkunft: 'claude'; begruendung: string }
);

export function offenerVorschlag(packungId: number): Vorschlag | null {
	return vorschlagLesen(packungId, ohneMarke('mahlgrad_vorschlag.shot_id'));
}

export function offenerOderRuhender(packungId: number): Vorschlag | null {
	return vorschlagLesen(packungId, 'TRUE');
}

function vorschlagLesen(packungId: number, bedingung: string): Vorschlag | null {
	const zeile = datenbank()
		.prepare(
			`SELECT id, striche, herkunft, begruendung, shot_id AS shotId
			FROM mahlgrad_vorschlag WHERE packung_id = ? AND zustand = 'offen'
				AND ${bedingung}`
		)
		.get(packungId);
	return zeile ? vorschlaege.parse(zeile) : null;
}

export function vorschlagVerlangen(id: number): void {
	if (!datenbank().prepare('SELECT 1 FROM mahlgrad_vorschlag WHERE id = ?').get(id)) {
		throw new Error(`Den Vorschlag ${id} gibt es nicht`);
	}
}

export function offenenBeenden(
	packungId: number,
	zustand: 'angenommen' | 'abgelehnt' | 'erledigt'
): void {
	datenbank()
		.prepare("UPDATE mahlgrad_vorschlag SET zustand = ? WHERE packung_id = ? AND zustand = 'offen'")
		.run(zustand, packungId);
}

export function raetClaudeSchonDazu(packungId: number, zeit: Appvorschlag['begruendung']): boolean {
	const offener = offenerVorschlag(packungId);
	if (offener?.herkunft !== 'claude') return false;
	return zeit === 'zu-schnell' ? offener.striche < 0 : offener.striche > 0;
}

export function vorschlagSpeichern({ jetzt, ...neuer }: Neuer): void {
	datenbank()
		.prepare(
			`INSERT INTO mahlgrad_vorschlag (packung_id, striche, herkunft, begruendung, shot_id, zustand,
				angelegt_am)
			VALUES (@packungId, @striche, @herkunft, @begruendung, @shotId, 'offen', @am)`
		)
		.run({ shotId: null, ...neuer, am: jetzt.toISOString() });
}
