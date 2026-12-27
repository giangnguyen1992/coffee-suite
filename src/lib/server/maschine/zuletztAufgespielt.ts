import { profiltitel } from '#lib/getraenke.ts';
import type { Getraenk } from '../rezeptbuch';
import { aufgespieltesLesen } from './gemerkt';
import { istSchreibenOffen } from './offeneSchreiben';

export interface Aufgespieltes {
	titel: string | null;
	rezeptversionId: number | null;
	schreibenIstOffen: boolean;
}

export function zuletztAufgespielt({
	kuerzel,
	getraenk
}: {
	kuerzel: string;
	getraenk: Getraenk;
}): Aufgespieltes | null {
	const aufgespieltes = aufgespieltesLesen(kuerzel, getraenk);
	if (!aufgespieltes) return null;
	const { fellowId, rezeptversionId, titel } = aufgespieltes;
	return {
		titel,
		rezeptversionId,
		schreibenIstOffen: istSchreibenOffen(fellowId)
	};
}

export function titelAmDisplay(platz: { kuerzel: string; getraenk: Getraenk }): string {
	return zuletztAufgespielt(platz)?.titel ?? profiltitel(platz.kuerzel, platz.getraenk);
}
