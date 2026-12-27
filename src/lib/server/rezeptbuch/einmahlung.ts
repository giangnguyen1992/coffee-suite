import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, zeitpunktAusText } from '../datenbank/spalten';
import { OHNE_VERSUCHE } from './entdecker';
import { GUELTIG, MIT_EINGESTELLTEM_MAHLGRAD, ohneMarke } from './shot';
import { HAT_GEPASST, ueblicheLaufzeit } from './ueblicheLaufzeit';
import { zeitBeurteilen } from './zeitregel';

const gespeicherte = z.object({
	am: zeitpunktAusText,
	shotId: z.string().nullable(),
	gilt: jaNein
});

const anwaerter = z.array(
	z.object({
		id: z.string(),
		rezeptversionId: z.number(),
		zeitpunkt: zeitpunktAusText,
		laufzeit: z.number(),
		ertrag: z.number(),
		hatGepasst: jaNein
	})
);

export interface Einmahlung {
	am: Date;
	shotId: string | null;
}

export function einmahlungLesen(packungId: number): Einmahlung | null {
	const zeile = datenbank()
		.prepare(
			`SELECT eingemahlen_am AS am, eingemahlen_shot_id AS shotId,
				${ohneMarke('eingemahlen_shot_id')} AS gilt
			FROM packung WHERE id = ? AND eingemahlen_am IS NOT NULL`
		)
		.get(packungId);
	if (!zeile) return null;
	const { gilt, ...einmahlung } = gespeicherte.parse(zeile);
	if (gilt || einmahlung.shotId === null) return einmahlung;
	return nachfolgerFinden(packungId, einmahlung.shotId);
}

function nachfolgerFinden(packungId: number, markierterId: string): Einmahlung | null {
	const zeilen = datenbank()
		.prepare(
			`SELECT shot.id, shot.rezeptversion_id AS rezeptversionId, shot.zeitpunkt, shot.laufzeit,
				shot.ertrag, ${HAT_GEPASST} AS hatGepasst
			FROM shot
			JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
			JOIN shot AS markierter ON markierter.id = @markierterId
			WHERE shot.packung_id = @packungId
				AND shot.laufzeit IS NOT NULL AND shot.ertrag IS NOT NULL AND ${GUELTIG}
				AND ${OHNE_VERSUCHE}
				AND (${HAT_GEPASST} OR (${MIT_EINGESTELLTEM_MAHLGRAD}
					AND (shot.zeitpunkt, shot.rowid) > (markierter.zeitpunkt, markierter.rowid)))
			ORDER BY shot.zeitpunkt, shot.rowid`
		)
		.all({ packungId, markierterId });
	const naechster = anwaerter.parse(zeilen).find(
		({ id, rezeptversionId, hatGepasst, ...shot }) =>
			hatGepasst ||
			zeitBeurteilen({
				shot,
				uebliche: ueblicheLaufzeit(rezeptversionId, id),
				eingemahlen: false
			}).zeit === 'passt'
	);
	return naechster ? { am: naechster.zeitpunkt, shotId: naechster.id } : null;
}
