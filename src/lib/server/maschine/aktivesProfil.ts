import type { Getraenk } from '../rezeptbuch';
import { fellowAdresseLesen } from '../umgebung';
import type { Stand } from './fellow';
import { gemerktesProfilLesen } from './gemerkt';
import { mitFellow, type Fellowproblem } from './mitFellow';
import { nachgeholteMerken } from './nachholen';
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
	| { ergebnis: 'keine-fellow' }
	| Fellowproblem;

export async function aktivesProfil(): Promise<AktivesProfil> {
	const host = fellowAdresseLesen();
	if (host === null) return { ergebnis: 'keine-fellow' };

	return mitFellow(host, async (fellow) => einordnen(await fellow.lesen()));
}

function einordnen(stand: Stand): AktivesProfil {
	nachgeholteMerken(stand);
	const { aktiveId, profile } = stand;
	const eigenes = aktiveId === null ? null : gemerktesProfilLesen(aktiveId);
	if (eigenes) {
		return { ergebnis: 'eigenes', name: profilname(eigenes.kuerzel, eigenes.getraenk), ...eigenes };
	}
	const titel = profile.find(({ id }) => id === aktiveId)?.title;
	return { ergebnis: 'fremdes', name: typeof titel === 'string' ? titel : null };
}
