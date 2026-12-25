import { istErlaubterWert, SHOTWERTE } from './shotwerte.ts';

const EINHEITEN = { ertrag: 'Gramm', sekundenDisplay: 'Sekunden' } as const;

export type Handwert = keyof typeof EINHEITEN;
export type Handwerte = Record<Handwert, number | null>;
type Gelesener = { wert: number | null } | { fehler: string };

export function handwertLesen(feld: Handwert, eingetippt: string): Gelesener {
	const text = eingetippt.trim().replace(',', '.');
	if (text === '') return { wert: null };
	if (!/^\d+(\.\d+)?$/.test(text)) return { fehler: 'Nur eine Zahl, etwa 28 oder 36,5' };
	const wert = Number(text);
	if (istErlaubterWert(feld, wert)) return { wert };
	const { bis } = SHOTWERTE[feld];
	if (wert === 0) return { fehler: `Mehr als 0 ${EINHEITEN[feld]}` };
	if (wert > bis) return { fehler: `Bis ${bis} ${EINHEITEN[feld]}` };
	return { fehler: 'Höchstens eine Stelle nach dem Komma' };
}
