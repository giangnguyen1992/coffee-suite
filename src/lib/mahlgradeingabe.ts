import { istErlaubterWert, SHOTWERTE } from './shotwerte.ts';

const { von, bis } = SHOTWERTE.mahlgrad;
const BEISPIEL = 'etwa 18,5';

export type Eingabe = { mahlgrad: number } | { fehler: string };

export function mahlgradAusText(text: string): Eingabe {
	const zahl = text.trim().replace(',', '.');
	if (!/^\d+(\.\d+)?$/.test(zahl)) {
		return { fehler: `Eine Zahl von ${von} bis ${bis}, ${BEISPIEL}` };
	}
	const mahlgrad = Number(zahl);
	if (istErlaubterWert('mahlgrad', mahlgrad)) return { mahlgrad };
	if (mahlgrad > bis) return { fehler: `Von ${von} bis ${bis}` };
	return { fehler: `Nur ganze und halbe Striche, ${BEISPIEL}` };
}
