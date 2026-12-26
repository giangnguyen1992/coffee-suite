import { z } from 'zod';
import { datenbank } from '../datenbank';
import { ohneMarke } from './shot';
import { gespeicherterWechselgrundSchema, jaNein, zeitpunktAusText } from './werte';

const VERFALLEN = gespeicherterWechselgrundSchema.enum.verfallen;

const RUHT_NICHT = `(beste_wechsel.grund = 'start' OR ${ohneMarke('beste_wechsel.shot_id')})`;

export const WECHSEL_GILT = `(beste_wechsel.grund <> '${VERFALLEN}' AND ${RUHT_NICHT})`;

const ENTSCHIEDEN_AM = `iif(
	beste_wechsel.grund = 'von-hand' AND beste_wechsel.shot_id IS NOT NULL,
	(SELECT zeitpunkt FROM shot WHERE shot.id = beste_wechsel.shot_id),
	gewechselt_am
)`;

const wechsel = z.object({ getrunkeneId: z.number().nullable(), gilt: jaNein });

export function ruhenderSieg(beste: { id: number; rezeptId: number }): number | null {
	const { getrunkeneId, gilt } = wechsel.parse(
		datenbank()
			.prepare(
				`SELECT shot.rezeptversion_id AS getrunkeneId, ${WECHSEL_GILT} AS gilt
				FROM beste_wechsel
				JOIN rezeptversion ON rezeptversion.id = beste_wechsel.rezeptversion_id
				LEFT JOIN shot ON shot.id = beste_wechsel.shot_id
				WHERE rezept_id = ? AND beste_wechsel.grund <> '${VERFALLEN}'
				ORDER BY gewechselt_am DESC, beste_wechsel.id DESC LIMIT 1`
			)
			.get(beste.rezeptId)
	);
	return gilt || getrunkeneId === beste.id ? null : getrunkeneId;
}

export function wurdeSeitdemEntschieden(rezeptId: number, zeitpunkt: Date): boolean {
	return jaNein.parse(
		datenbank()
			.prepare(
				`SELECT EXISTS (
					SELECT 1
					FROM beste_wechsel JOIN rezeptversion ON rezeptversion.id = beste_wechsel.rezeptversion_id
					WHERE rezept_id = ? AND beste_wechsel.grund <> 'start' AND ${WECHSEL_GILT}
						AND ${ENTSCHIEDEN_AM} > ?
				)`
			)
			.pluck()
			.get(rezeptId, zeitpunkt.toISOString())
	);
}

export function zuletztVonHandGewaehlt(rezeptId: number): Date | null {
	return zeitpunktAusText.nullable().parse(
		datenbank()
			.prepare(
				`SELECT max(${ENTSCHIEDEN_AM})
				FROM beste_wechsel JOIN rezeptversion ON rezeptversion.id = beste_wechsel.rezeptversion_id
				WHERE rezept_id = ? AND beste_wechsel.grund = 'von-hand' AND ${WECHSEL_GILT}`
			)
			.pluck()
			.get(rezeptId)
	);
}

export function ruhendeVerfallenLassen(rezeptversionId: number): void {
	datenbank()
		.prepare(
			`UPDATE beste_wechsel SET grund = '${VERFALLEN}'
			WHERE NOT ${RUHT_NICHT} AND rezeptversion_id IN (
				SELECT andere.id
				FROM rezeptversion AS eine JOIN rezeptversion AS andere USING (rezept_id)
				WHERE eine.id = ?
			)`
		)
		.run(rezeptversionId);
}
