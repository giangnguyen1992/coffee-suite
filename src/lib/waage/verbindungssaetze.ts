import type { Verbindung } from './waage.svelte.ts';

export const VERBINDUNGSSAETZE: Record<Verbindung, string | undefined> = {
	ohneBluetooth: undefined,
	unbekannt: 'Dieser Browser kennt die Waage nicht.',
	vergisst: 'Dieser Browser findet die Waage nicht von selbst wieder.',
	sucht: undefined,
	verbunden: undefined
};
