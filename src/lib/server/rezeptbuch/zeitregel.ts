import { ohneRechenrest } from './werte';

export interface Messung {
	laufzeit: number;
	ertrag: number;
}

export type Urteil =
	| { zeit: 'passt' }
	| { zeit: 'zu-schnell' | 'zu-langsam'; striche: number }
	| { zeit: 'ohne-urteil' };

export type Auffaellig = 'zu-schnell' | 'zu-langsam';

const KUERZESTE = { laufzeit: 9, ertrag: 36 };
const LAENGSTE = { laufzeit: 20, ertrag: 36 };

export function zeitBeurteilen({
	shot,
	uebliche,
	eingemahlen
}: {
	shot: Messung;
	uebliche: Messung | null;
	eingemahlen: boolean;
}): Urteil {
	if (uebliche) {
		const anteil = anteilAn(uebliche, shot);
		return anteil >= 0.8 && anteil <= 1.2 ? { zeit: 'passt' } : verstellen(anteil);
	}
	if (eingemahlen) return { zeit: 'ohne-urteil' };
	if (anteilAn(KUERZESTE, shot) < 1) return verstellen(anteilAn(KUERZESTE, shot));
	if (anteilAn(LAENGSTE, shot) > 1) return verstellen(anteilAn(LAENGSTE, shot));
	return { zeit: 'passt' };
}

export function auffaelligkeitBeurteilen(shot: Messung, uebliche: Messung): Auffaellig | null {
	const anteil = anteilAn(uebliche, shot);
	if (anteil < 0.7) return 'zu-schnell';
	return anteil > 1.3 ? 'zu-langsam' : null;
}

function anteilAn(soll: Messung, { laufzeit, ertrag }: Messung): number {
	return ohneRechenrest((laufzeit * soll.ertrag) / (ertrag * soll.laufzeit));
}

function verstellen(anteil: number): Urteil {
	return anteil < 1
		? { zeit: 'zu-schnell', striche: anteil <= 0.6 ? -2 : -1 }
		: { zeit: 'zu-langsam', striche: anteil >= 1.4 ? 2 : 1 };
}
