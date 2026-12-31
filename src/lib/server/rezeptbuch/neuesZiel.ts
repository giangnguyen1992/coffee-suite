import { z } from 'zod';
import { grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { datenbank } from '../datenbank';
import { besteWechseln } from './beste';
import { duellVerlangen, laufzeitVomSieger } from './duell';
import { rezeptversionLesen } from './rezeptversion';
import { rezeptversionAnlegen } from './rezeptversionAnlegen';
import { shot } from './verlauf';
import { ruhendeVerfallenLassen } from './wechsel';
import { ohneRechenrest } from './werte';

export type Zielergebnis =
	| { ergebnis: 'gespeichert' | 'unveraendert'; rezeptversionId: number }
	| { ergebnis: 'geschlossen' }
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] };

export function neuesZielUebernehmen({
	shotId,
	jetzt
}: {
	shotId: string;
	jetzt: Date;
}): Zielergebnis {
	return datenbank()
		.transaction((): Zielergebnis => {
			const { zaehltGrund, urteil, folge, zustand, rezeptversionId } = duellVerlangen(
				shotId,
				jetzt
			);
			const ertrag = shot(shotId)?.ertrag ?? null;
			if (zaehltGrund !== 'menge-verfehlt' || urteil !== 'besser' || ertrag === null) {
				throw new Error(`Aus dem Shot ${shotId} wird kein neues Ziel (${zaehltGrund}, ${urteil})`);
			}
			if (zustand !== 'aenderbar') return { ergebnis: 'geschlossen' };
			if (folge === 'neues-ziel') {
				return { ergebnis: 'unveraendert', rezeptversionId: uebernommenes(shotId) };
			}

			const getrunkene = rezeptversionLesen(rezeptversionId);
			const verhaeltnis = ohneRechenrest(ertrag / getrunkene.dosis, 15);
			const verstoesse = grenzenPruefen({ ...getrunkene, verhaeltnis });
			if (verstoesse.length > 0) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse };
			const ziel = rezeptversionAnlegen({
				vorgaengerId: rezeptversionId,
				verhaeltnis,
				herkunft: 'neues-ziel',
				jetzt
			});
			if (!getrunkene.istVersuch) ruhendeVerfallenLassen(rezeptversionId);
			const duellId = folgeSpeichern(shotId);
			besteWechseln(ziel.rezeptversionId, 'neues-ziel', jetzt, { shotId, duellId });
			if (getrunkene.istVersuch) laufzeitVomSieger(shotId, jetzt);
			return { ergebnis: 'gespeichert', rezeptversionId: ziel.rezeptversionId };
		})
		.immediate();
}

function uebernommenes(shotId: string): number {
	return z
		.number()
		.parse(
			datenbank()
				.prepare('SELECT rezeptversion_id FROM beste_wechsel WHERE shot_id = ?')
				.pluck()
				.get(shotId)
		);
}

function folgeSpeichern(shotId: string): number {
	return z
		.number()
		.parse(
			datenbank()
				.prepare(`UPDATE duell SET folge = 'neues-ziel' WHERE shot_id = ? RETURNING id`)
				.pluck()
				.get(shotId)
		);
}
