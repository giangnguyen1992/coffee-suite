import { z } from 'zod';
import { grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { datenbank } from '../datenbank';
import { rezeptversionLesen } from './rezeptversion';
import type { Angelegte } from './rezeptversionAnlegen';
import { istNieProbierterVersuch } from './tipp';
import { vonHandAnlegen } from './vonHand';
import { wirdAngeboten } from './weggefallen';

const dosisSchema = z.number();

export type Dosisergebnis =
	| Angelegte
	| { ergebnis: 'ueberholt' }
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] };

export function dosisAendern(eingabe: {
	rezeptversionId: number;
	dosis: number;
	jetzt: Date;
}): Dosisergebnis {
	const { rezeptversionId, jetzt } = eingabe;
	const dosis = dosisSchema.parse(eingabe.dosis);
	return datenbank()
		.transaction((): Dosisergebnis => {
			const bisherige = rezeptversionLesen(rezeptversionId);
			if (!wirdAngeboten(bisherige) || istNieProbierterVersuch(rezeptversionId)) {
				return { ergebnis: 'ueberholt' };
			}
			const verstoesse = grenzenPruefen({ ...bisherige, dosis });
			if (verstoesse.length > 0) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse };
			const { mahlgradAbstand } = bisherige;
			return vonHandAnlegen(bisherige, { dosis, mahlgradAbstand, herkunft: 'von-hand' }, jetzt);
		})
		.immediate();
}
