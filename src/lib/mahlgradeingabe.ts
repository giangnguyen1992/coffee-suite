import { istErlaubterWert, SHOTWERTE } from './shotwerte.ts';
import type { Zahleingabe } from './zahleingabe.ts';

const { von, bis } = SHOTWERTE.mahlgrad;
const BEISPIEL = 'etwa 18,5';

export function mahlgradAusText(text: string): Zahleingabe {
	const ziffern = text.trim().replace(',', '.');
	if (!/^\d+(\.\d+)?$/.test(ziffern)) {
		return { fehler: `Eine Zahl von ${von} bis ${bis}, ${BEISPIEL}` };
	}
	const mahlgrad = Number(ziffern);
	if (istErlaubterWert('mahlgrad', mahlgrad)) return { zahl: mahlgrad };
	if (mahlgrad > bis) return { fehler: `Von ${von} bis ${bis}` };
	return { fehler: `Nur ganze und halbe Striche, ${BEISPIEL}` };
}
