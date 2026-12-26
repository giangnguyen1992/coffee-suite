import { besteWaehlen } from './beste';
import { kannDuellGeben } from './duell';
import type { Gespeicherte } from './rezeptversion';
import { rezeptversionAnlegen, type Angelegte } from './rezeptversionAnlegen';

export function istVonHand({ herkunft }: Pick<Gespeicherte, 'herkunft'>): boolean {
	return herkunft === 'von-hand' || herkunft === 'von-hand-claude';
}

export function vonHandAnlegen(
	{ id: vorgaengerId, rezeptId }: Gespeicherte,
	neue: { dosis: number; mahlgradAbstand: number; herkunft: 'von-hand' | 'von-hand-claude' },
	jetzt: Date
): Angelegte {
	const angelegte = rezeptversionAnlegen({ vorgaengerId, ...neue, jetzt });
	if (!kannDuellGeben(rezeptId, jetzt)) {
		besteWaehlen({ rezeptversionId: angelegte.rezeptversionId, jetzt });
	}
	return angelegte;
}
