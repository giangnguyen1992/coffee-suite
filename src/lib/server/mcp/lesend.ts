import type { CallToolResult } from '@modelcontextprotocol/server';
import { karte } from '../bohnenkatalog';
import { gemeldet } from './gemeldet';

export const HOECHSTENS_ZEICHEN = 40_000;

export class Unbekannt extends Error {}

export function bohneVerlangen(id: number): void {
	if (!karte(id)) throw new Unbekannt('Diese Bohne gibt es nicht.');
}

export function lesend<Eingabe>(antworten: (eingabe: Eingabe, jetzt: Date) => object) {
	return gemeldet((eingabe: Eingabe): CallToolResult => {
		try {
			const text = JSON.stringify(antworten(eingabe, new Date()));
			if (text.length > HOECHSTENS_ZEICHEN) {
				throw new Error(`Die Antwort wäre mit ${text.length} Zeichen zu lang`);
			}
			return { content: [{ type: 'text', text }] };
		} catch (fehler) {
			if (!(fehler instanceof Unbekannt)) throw fehler;
			return { content: [{ type: 'text', text: fehler.message }], isError: true };
		}
	});
}
