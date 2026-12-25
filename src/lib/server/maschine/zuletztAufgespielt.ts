import type { Getraenk } from '../rezeptbuch';
import { aufgespieltesLesen } from './gemerkt';
import { istSchreibenOffen } from './offeneSchreiben';
import { profilname } from './profil';

export interface Aufgespieltes {
	name: string;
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
	const { fellowId, rezeptversionId } = aufgespieltes;
	return {
		name: profilname(kuerzel, getraenk),
		rezeptversionId,
		schreibenIstOffen: istSchreibenOffen(fellowId)
	};
}
