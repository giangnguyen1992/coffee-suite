import { datenbank } from '../datenbank';
import { rezeptversionLesen } from './rezeptversion';
import { wirdAngeboten } from './weggefallen';
import type { Wechselgrund } from './werte';

export function besteWaehlen({
	rezeptversionId,
	jetzt
}: {
	rezeptversionId: number;
	jetzt: Date;
}): 'gewechselt' | 'unveraendert' | 'ueberholt' {
	return datenbank()
		.transaction(() => {
			const gewaehlte = rezeptversionLesen(rezeptversionId);
			if (!wirdAngeboten(gewaehlte)) return 'ueberholt';
			if (gewaehlte.istBeste) return 'unveraendert';
			besteWechseln(rezeptversionId, 'von-hand', jetzt);
			return 'gewechselt';
		})
		.immediate();
}

export function besteWechseln(
	rezeptversionId: number,
	grund: Wechselgrund,
	jetzt: Date,
	{ shotId = null, duellId = null }: { shotId?: string | null; duellId?: number | null } = {}
): void {
	datenbank()
		.prepare(
			`INSERT INTO beste_wechsel (rezeptversion_id, grund, shot_id, duell_id, gewechselt_am)
			VALUES (?, ?, ?, ?, ?)`
		)
		.run(rezeptversionId, grund, shotId, duellId, jetzt.toISOString());
}
