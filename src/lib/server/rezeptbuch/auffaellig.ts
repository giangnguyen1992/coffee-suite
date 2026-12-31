import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, zeitpunktAusText } from '../datenbank/spalten';
import { einmahlungLesen } from './einmahlung';
import { OHNE_VERSUCHE } from './entdecker';
import { GUELTIG, MIT_EINGESTELLTEM_MAHLGRAD } from './shot';
import { ueblicheLaufzeit } from './ueblicheLaufzeit';
import { auffaelligkeitBeurteilen, type Auffaellig } from './zeitregel';

const beurteilbare = z.object({
	rezeptversionId: z.number(),
	packungId: z.number(),
	zeitpunkt: zeitpunktAusText,
	laufzeit: z.number(),
	ertrag: z.number()
});

const entschiedene = z.object({ warAuffaellig: jaNein, zaehltDoch: jaNein });

export function auffaelligLesen(shotId: string): Auffaellig | null {
	const zeile = datenbank()
		.prepare(
			`SELECT shot.rezeptversion_id AS rezeptversionId, packung_id AS packungId, zeitpunkt,
				laufzeit, ertrag
			FROM shot
			JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
			LEFT JOIN duell ON duell.shot_id = shot.id
			WHERE shot.id = ? AND laufzeit IS NOT NULL AND ertrag IS NOT NULL
				AND ${GUELTIG} AND ${OHNE_VERSUCHE} AND ${MIT_EINGESTELLTEM_MAHLGRAD}
				AND NOT EXISTS (SELECT 1 FROM uebliche_laufzeit WHERE shot_id = shot.id)
				AND (duell.id IS NULL OR zaehlt_doch
					OR zaehlt_grund IN ('auffaellig', 'neue-packung', 'mitgerueckt'))`
		)
		.get(shotId);
	if (!zeile) return null;
	const { rezeptversionId, packungId, zeitpunkt, ...messung } = beurteilbare.parse(zeile);
	const einmahlung = einmahlungLesen(packungId);
	const uebliche = ueblicheLaufzeit(rezeptversionId, shotId);
	if (!einmahlung || zeitpunkt <= einmahlung.am || !uebliche) return null;
	return auffaelligkeitBeurteilen(messung, uebliche);
}

export function bleibtAussenVor(shotId: string): boolean {
	const zeile = datenbank()
		.prepare(
			`SELECT zaehlt_grund = 'auffaellig' AS warAuffaellig, zaehlt_doch AS zaehltDoch
			FROM duell WHERE shot_id = ?`
		)
		.get(shotId);
	if (!zeile) return auffaelligLesen(shotId) !== null;
	const { warAuffaellig, zaehltDoch } = entschiedene.parse(zeile);
	return !zaehltDoch && (warAuffaellig || auffaelligLesen(shotId) !== null);
}
