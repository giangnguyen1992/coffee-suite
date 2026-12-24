import { z } from 'zod';
import { datenbank } from '../datenbank';
import { rezeptversionLesen } from './rezeptversion';
import { rezeptversionAnlegen, type Angelegte } from './rezeptversionAnlegen';

const dosisSchema = z.number();

export function dosisAendern(eingabe: {
	rezeptversionId: number;
	dosis: number;
	jetzt: Date;
}): Angelegte {
	const { rezeptversionId, jetzt } = eingabe;
	const dosis = dosisSchema.parse(eingabe.dosis);
	return datenbank()
		.transaction((): Angelegte => {
			const { mahlgradAbstand } = rezeptversionLesen(rezeptversionId);
			return rezeptversionAnlegen({
				vorgaengerId: rezeptversionId,
				dosis,
				mahlgradAbstand,
				herkunft: 'von-hand',
				jetzt
			});
		})
		.immediate();
}
