import type { Werte } from './wartende.svelte.ts';

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

export const SCHON_EINGETRAGEN = 'Der Shot war schon eingetragen';

export function wertetext({ ertrag, laufzeit }: Werte): string {
	return `${zahlen.format(ertrag)} g in ${zahlen.format(laufzeit)} s`;
}
