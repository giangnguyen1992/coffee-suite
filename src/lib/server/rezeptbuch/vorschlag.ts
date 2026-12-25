import { z } from 'zod';
import { datenbank } from '../datenbank';
import { ohneMarke } from './shot';

const vorschlaege = z.object({
	id: z.number(),
	striche: z.number(),
	herkunft: z.enum(['app']),
	begruendung: z.enum(['zu-schnell', 'zu-langsam']),
	shotId: z.string().nullable()
});

export type Vorschlag = z.infer<typeof vorschlaege>;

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

export function vorschlagen(neuer: {
	packungId: number;
	shotId: string;
	striche: number;
	begruendung: Vorschlag['begruendung'];
	jetzt: Date;
}): void {
	datenbank()
		.prepare(
			`INSERT INTO mahlgrad_vorschlag (packung_id, striche, herkunft, begruendung, shot_id, zustand,
				angelegt_am)
			VALUES (@packungId, @striche, 'app', @begruendung, @shotId, 'offen', @am)`
		)
		.run({ ...neuer, am: neuer.jetzt.toISOString() });
}
