import type { Getraenk } from '../rezeptbuch';
import { fellowAdresseLesen } from '../umgebung';
import { fellowAnmelden } from './fellow';
import { gemerktesProfilLesen } from './gemerkt';
import { profilname } from './profil';

export type AktivesProfil =
	| {
			ergebnis: 'eigenes';
			kuerzel: string;
			getraenk: Getraenk;
			name: string;
			rezeptversionId: number | null;
	  }
	| { ergebnis: 'fremdes'; name: string | null }
	| { ergebnis: 'keine-fellow' };

export async function aktivesProfil(): Promise<AktivesProfil> {
	const host = fellowAdresseLesen();
	if (host === null) return { ergebnis: 'keine-fellow' };

	const fellow = await fellowAnmelden(host);
	const { aktiveId, profile } = await fellow.lesen();
	const eigenes = aktiveId === null ? null : gemerktesProfilLesen(aktiveId);
	if (eigenes) {
		return { ergebnis: 'eigenes', name: profilname(eigenes.kuerzel, eigenes.getraenk), ...eigenes };
	}
	const titel = profile.find(({ id }) => id === aktiveId)?.title;
	return { ergebnis: 'fremdes', name: typeof titel === 'string' ? titel : null };
}
