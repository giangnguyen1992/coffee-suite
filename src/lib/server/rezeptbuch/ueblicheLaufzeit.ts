import { z } from 'zod';
import { datenbank } from '../datenbank';
import { OHNE_VERSUCHE } from './entdecker';
import { GUELTIG } from './shot';
import type { Messung } from './zeitregel';

export const HAT_GEPASST = `EXISTS (
	SELECT 1 FROM uebliche_laufzeit WHERE shot_id = shot.id AND uebliche_laufzeit.grund <> 'erster'
)`;

const messungen = z.object({ laufzeit: z.number(), ertrag: z.number() });

export function ueblicheLaufzeit(rezeptversionId: number, vorShotId?: string): Messung | null {
	const zeile = datenbank()
		.prepare(
			`SELECT laufzeit, ertrag
			FROM uebliche_laufzeit
			JOIN shot ON shot.id = shot_id
			JOIN rezeptversion AS gemessen ON gemessen.id = shot.rezeptversion_id
			JOIN rezeptversion AS gesucht ON gesucht.id = @rezeptversionId
			WHERE ${GUELTIG} AND ${OHNE_VERSUCHE}
				AND gemessen.rezept_id = gesucht.rezept_id
				AND gemessen.mahlgrad_abstand = gesucht.mahlgrad_abstand
				AND gemessen.dosis = gesucht.dosis
				AND gemessen.druckverlauf = gesucht.druckverlauf
				AND (@vorShotId IS NULL
					OR shot.rowid < (SELECT rowid FROM shot WHERE id = @vorShotId))
			ORDER BY gesetzt_am DESC, uebliche_laufzeit.id DESC LIMIT 1`
		)
		.get({ rezeptversionId, vorShotId: vorShotId ?? null });
	return zeile ? messungen.parse(zeile) : null;
}

export function ueblicheLaufzeitSetzen(
	shotId: string,
	grund: 'einmahlen' | 'verstellen' | 'passt-so' | 'erster' | 'entdecker',
	jetzt: Date
): void {
	datenbank()
		.prepare('INSERT INTO uebliche_laufzeit (shot_id, grund, gesetzt_am) VALUES (?, ?, ?)')
		.run(shotId, grund, jetzt.toISOString());
}
