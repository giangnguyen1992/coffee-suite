import { tagImMonat } from './datum.ts';
import type { Stimmung } from './figuren.ts';
import { PASST, WORTE } from './reglerworte.ts';
import type { Position, RebuyVerdict } from './server/taste/index.ts';
import type { Erinnerung } from './server/zeugnisstand.ts';
import { istPur } from './tippsaetze.ts';

export const KAUFURTEILE: Record<RebuyVerdict, string> = {
	'nicht-nochmal': 'Nicht nochmal',
	'gern-mal': 'Gern mal',
	'immer-wieder': 'Immer wieder'
};
export const URTEILSSTIMMUNG: Record<RebuyVerdict, Stimmung> = {
	'nicht-nochmal': 'pech',
	'gern-mal': 'wartet',
	'immer-wieder': 'sieg'
};
export const STUFEN = ['nicht-nochmal', 'gern-mal', 'immer-wieder'] as const;

const HOEHE_ZU_BREITE = 0.7;
const NEBENAN = 0.13;
const NAH = 0.24;
const RUNDUNG = 1e-9;

export function stelleInWorten({ fruity: fruchtig, bold: kraeftig }: Position): string {
	const worte = [
		richtung(fruchtig, 'schokoladig', 'fruchtig'),
		richtung(kraeftig, 'mild', 'kräftig')
	];
	return worte.filter(Boolean).join(', ') || 'genau dazwischen';
}

function richtung(anteil: number, wenig: string, viel: string): string {
	const abstand = Math.abs(anteil - 0.5);
	if (abstand < 0.09) return '';
	const wort = anteil < 0.5 ? wenig : viel;
	if (abstand < 0.22) return `eher ${wort}`;
	return abstand < 0.38 ? wort : `sehr ${wort}`;
}

export function nachbar<Bohne extends { stelle: Position }>(
	stelle: Position,
	fruehere: Bohne[]
): Bohne | undefined {
	const weite = (bohne: Bohne) => entfernung(bohne.stelle, stelle);
	const [naechste] = fruehere.toSorted((a, b) => weite(a) - weite(b));
	return naechste && weite(naechste) < NEBENAN ? naechste : undefined;
}

export function liegenNahBeieinander(eine: Position, andere: Position): boolean {
	return entfernung(eine, andere) <= NAH + RUNDUNG;
}

function entfernung(eine: Position, andere: Position): number {
	const hoehe = (eine.bold - andere.bold) * HOEHE_ZU_BREITE;
	return Math.hypot(eine.fruity - andere.fruity, hoehe);
}

export function ortssatz(
	stelle: Position,
	fruehere: { bohne: string; stelle: Position }[]
): string {
	const daneben = nachbar(stelle, fruehere);
	return stelleInWorten(stelle) + (daneben ? `, neben ${daneben.bohne}` : '');
}

export function zuletztsatz(zuletzt: Erinnerung): string {
	const art = istPur(zuletzt.getraenk) ? 'pur' : 'milch';
	const worte = (['staerke', 'geschmack'] as const).flatMap((regler) => {
		const stufe = zuletzt[regler];
		return stufe === null ? [] : (WORTE[regler][art].stufen[stufe + 2] ?? []);
	});
	const wort = worte.find((eines) => eines !== PASST) ?? worte[0];
	return wort ? `Zuletzt: „${wort}“` : `Zuletzt am ${tagImMonat(zuletzt.zeitpunkt)}`;
}
