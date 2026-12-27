import { tagImMonat } from './datum.ts';
import type { Stimmung } from './figuren.ts';
import { BEUGUNG, GETRAENKE } from './getraenke.ts';
import { PASST, WORTE } from './reglerworte.ts';
import type { Kaufurteil, Stelle } from './server/geschmack/index.ts';
import type { Erinnerung } from './server/zeugnisstand.ts';
import { istPur } from './tippsaetze.ts';

export const KAUFURTEILE: Record<Kaufurteil, string> = {
	'nicht-nochmal': 'Nicht nochmal',
	'gern-mal': 'Gern mal',
	'immer-wieder': 'Immer wieder'
};
export const URTEILSSTIMMUNG: Record<Kaufurteil, Stimmung> = {
	'nicht-nochmal': 'pech',
	'gern-mal': 'wartet',
	'immer-wieder': 'sieg'
};
export const STUFEN = ['nicht-nochmal', 'gern-mal', 'immer-wieder'] as const;

const HOEHE_ZU_BREITE = 0.7;
const NEBENAN = 0.13;
const NAH = 0.24;
const RUNDUNG = 1e-9;

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export function stelleInWorten({ fruchtig, kraeftig }: Stelle): string {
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

export function nachbar<Bohne extends { stelle: Stelle }>(
	stelle: Stelle,
	fruehere: Bohne[]
): Bohne | undefined {
	const weite = (bohne: Bohne) => entfernung(bohne.stelle, stelle);
	const [naechste] = fruehere.toSorted((a, b) => weite(a) - weite(b));
	return naechste && weite(naechste) < NEBENAN ? naechste : undefined;
}

export function liegenNahBeieinander(eine: Stelle, andere: Stelle): boolean {
	return entfernung(eine, andere) <= NAH + RUNDUNG;
}

function entfernung(eine: Stelle, andere: Stelle): number {
	const hoehe = (eine.kraeftig - andere.kraeftig) * HOEHE_ZU_BREITE;
	return Math.hypot(eine.fruchtig - andere.fruchtig, hoehe);
}

export function ortssatz(stelle: Stelle, fruehere: { bohne: string; stelle: Stelle }[]): string {
	const daneben = nachbar(stelle, fruehere);
	return stelleInWorten(stelle) + (daneben ? `, neben ${daneben.bohne}` : '');
}

export function erinnerungszeilen({ shots, duelle, bestes, zuletzt }: Erinnerung): string[] {
	const anzahl = [shots > 0 && zaehlen(shots, 'Shot'), duelle > 0 && zaehlen(duelle, 'Duell')];
	return [
		anzahl.filter(Boolean).join(', '),
		bestes &&
			`${BEUGUNG[bestes.getraenk].bestes}: ${GETRAENKE[bestes.getraenk]}, ${zahlen.format(bestes.ertrag)}\u00a0g, ${zahlen.format(bestes.temperatur)}\u00a0°C`,
		zuletzt && zuletztsatz(zuletzt)
	].flatMap((zeile) => zeile || []);
}

function zaehlen(anzahl: number, wort: 'Shot' | 'Duell'): string {
	return `${anzahl} ${wort}${anzahl === 1 ? '' : wort === 'Shot' ? 's' : 'e'}`;
}

function zuletztsatz(zuletzt: NonNullable<Erinnerung['zuletzt']>): string {
	const art = istPur(zuletzt.getraenk) ? 'pur' : 'milch';
	const worte = (['staerke', 'geschmack'] as const).flatMap((regler) => {
		const stufe = zuletzt[regler];
		return stufe === null ? [] : (WORTE[regler][art].stufen[stufe + 2] ?? []);
	});
	const wort = worte.find((eines) => eines !== PASST) ?? worte[0];
	return wort ? `Zuletzt: „${wort}“` : `Zuletzt am ${tagImMonat(zuletzt.zeitpunkt)}`;
}
