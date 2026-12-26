import type { Shot } from '#lib/server/rezeptbuch/index.ts';
import type { Werte } from './wartende.svelte.ts';

type Messwerte = Pick<Shot, 'ertrag' | 'laufzeit' | 'sekundenDisplay'>;

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export const SCHON_EINGETRAGEN = 'Der Shot war schon eingetragen';

export function wertetext({ ertrag, laufzeit }: Werte): string {
	return `${zahlen.format(ertrag)} g in ${zahlen.format(laufzeit)} s`;
}

export function gemesseneWerte({
	ertrag,
	laufzeit,
	sekundenDisplay
}: Messwerte): string | undefined {
	const gramm = ertrag === null ? undefined : `${zahlen.format(ertrag)} g`;
	if (laufzeit !== null) {
		return [gramm, `${zahlen.format(laufzeit)} s`].filter(Boolean).join(' in ');
	}
	const display =
		sekundenDisplay === null ? undefined : `${zahlen.format(sekundenDisplay)} s am Display`;
	return [gramm, display].filter(Boolean).join(', ') || undefined;
}

export function eckdaten(getrunkener: Messwerte, temperatur: number): string {
	const gemessene = gemesseneWerte(getrunkener) ?? 'ohne Gramm und Zeit';
	return `${gemessene}, ${zahlen.format(temperatur)} °C`;
}
