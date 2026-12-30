import type { Druckverlauf, Roestgrad } from '../rezeptbuch';
import { speichern, startvorschlagSpeichern } from './index';

const ANGELEGT = new Date('2026-12-01T00:00:00.000Z');

export function bohneAnlegen(roestgrad: Roestgrad = 'mittel', jetzt = ANGELEGT) {
	const angaben = { name: 'Nordlicht', roestgrad, pastellfarbe: 'rosa' } as const;
	const versuch = speichern({ angaben, trotzdem: true, quelle: 'app', jetzt });
	if (versuch.ergebnis !== 'gespeichert') throw new Error(`Es kam ${versuch.ergebnis}`);
	return { bohneId: versuch.bohneId, packungId: versuch.packungId ?? 0 };
}

export function umbenennen(bohneId: number, name: string): void {
	const angaben = { name, roestgrad: 'mittel' } as const;
	speichern({ id: bohneId, angaben, trotzdem: true, quelle: 'app', jetzt: ANGELEGT });
}

export function startvorschlagAnlegen(
	bohneId: number,
	art: 'milch' | 'espresso',
	werte: { dosis: number; verhaeltnis: number; temperatur: number; druckverlauf: Druckverlauf },
	begruendung: string
): void {
	const { ergebnis } = startvorschlagSpeichern({
		bohneId,
		[art]: { ...werte, begruendung },
		jetzt: ANGELEGT
	});
	if (ergebnis !== 'gespeichert') throw new Error(`Es kam ${ergebnis}`);
}
