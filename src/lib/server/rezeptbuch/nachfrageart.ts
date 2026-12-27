import { duell, kannEtwasAendern, type Duell } from './duell';
import { nimmtReglerAn } from './regler';
import { shothinweis, type Shothinweis } from './shothinweis';

export type Nachfrageart =
	| { art: 'hinweis'; hinweis: Shothinweis }
	| { art: 'duell'; duell: Duell }
	| { art: 'regler' };

export function nachfrageart(shotId: string, jetzt: Date): Nachfrageart | null {
	const hinweis = shothinweis({ id: shotId }, jetzt);
	if (hinweis) return { art: 'hinweis', hinweis };
	const seinDuell = duell(shotId, jetzt);
	if (seinDuell) return istBeantwortbar(seinDuell) ? { art: 'duell', duell: seinDuell } : null;
	return nimmtReglerAn(shotId, jetzt) ? { art: 'regler' } : null;
}

function istBeantwortbar(gesuchtes: Duell): boolean {
	const { zustand } = gesuchtes;
	return (zustand === 'offen' || zustand === 'aenderbar') && kannEtwasAendern(gesuchtes);
}
