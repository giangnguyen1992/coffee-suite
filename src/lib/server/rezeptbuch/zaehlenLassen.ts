import { datenbank } from '../datenbank';
import { duellVerlangen, type Urteilsergebnis } from './duell';
import { alterBeurteilen, mengeBeruecksichtigen } from './duellregel';
import { ertragVon, mengeBeurteilen } from './mengenregel';
import { rezeptversionLesen } from './rezeptversion';
import { shotVerlangen } from './shot';

export function zaehlenLassen({ shotId, jetzt }: { shotId: string; jetzt: Date }): Urteilsergebnis {
	return datenbank()
		.transaction((): Urteilsergebnis => {
			const bisheriges = duellVerlangen(shotId, jetzt);
			const { rezeptversionId, vergleichsShotId, zeitpunkt, zaehltDoch, zustand } = bisheriges;
			if (zaehltDoch && (zustand === 'offen' || zustand === 'aenderbar')) {
				return { ergebnis: 'unveraendert', duell: bisheriges };
			}
			if (zustand !== 'auffaellig') return { ergebnis: 'geschlossen', duell: bisheriges };

			const ziel = ertragVon(rezeptversionLesen(rezeptversionId));
			const { grund, duell: neues } = mengeBeruecksichtigen(
				alterBeurteilen(zeitpunkt, shotVerlangen(vergleichsShotId)),
				mengeBeurteilen(shotVerlangen(shotId).ertrag, ziel)
			);
			datenbank()
				.prepare('UPDATE duell SET zaehlt = ?, zaehlt_grund = ?, zaehlt_doch = 1 WHERE shot_id = ?')
				.run(Number(neues.zaehlt), grund, shotId);
			return { ergebnis: 'gespeichert', duell: duellVerlangen(shotId, jetzt) };
		})
		.immediate();
}
