import { z } from 'zod';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import { letzteAenderung } from './grundwert';
import { offenePackung } from './packung';
import { rezeptversionLesen } from './rezeptversion';
import { herkunftSchema, type Herkunft } from './werte';

const VON_CLAUDE: Herkunft[] = ['von-hand-claude', 'tipp-claude', 'entdecker-claude'];
const verstellende = z.object({ herkunft: herkunftSchema, angelegtAm: zeitpunktAusText });

export function mahlgradVonClaude(rezeptversionId: number): boolean {
	const packungId = offenePackung(rezeptversionLesen(rezeptversionId).bohneId);
	const letzte = packungId === null ? null : letzteAenderung(packungId);
	if (!letzte) return false;
	const eigene = zuletztVerstellende(rezeptversionId);
	return eigene && eigene.angelegtAm > letzte.geaendertAm
		? VON_CLAUDE.includes(eigene.herkunft)
		: letzte.quelle === 'claude';
}

function zuletztVerstellende(rezeptversionId: number): z.infer<typeof verstellende> | null {
	const zeile = datenbank()
		.prepare(
			`WITH RECURSIVE mit_gleichem_abstand AS (
				SELECT id, vorgaenger_id, mahlgrad_abstand, herkunft, angelegt_am
				FROM rezeptversion WHERE id = ?
				UNION ALL
				SELECT davor.id, davor.vorgaenger_id, davor.mahlgrad_abstand, davor.herkunft,
					davor.angelegt_am
				FROM mit_gleichem_abstand AS danach
				JOIN rezeptversion AS davor ON davor.id = danach.vorgaenger_id
					AND davor.mahlgrad_abstand = danach.mahlgrad_abstand
			)
			SELECT herkunft, angelegt_am AS angelegtAm FROM mit_gleichem_abstand
			WHERE vorgaenger_id IS NOT NULL
				AND vorgaenger_id NOT IN (SELECT id FROM mit_gleichem_abstand)`
		)
		.get(rezeptversionId);
	return zeile ? verstellende.parse(zeile) : null;
}
