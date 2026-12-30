import type { Getraenk } from '../rezeptbuch';
import { fellowAdresseLesen } from '../environment';
import type { Stand } from './fellow';
import { gemerktesProfilLesen } from './gemerkt';
import { mitFellow, type Fellowproblem } from './mitFellow';
import { nachgeholteMerken } from './nachholen';

export type AktivesProfil =
	| {
			ergebnis: 'eigenes';
			kuerzel: string;
			getraenk: Getraenk;
			name: string | null;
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
	const gelesener = profile.find(({ id }) => id === aktiveId)?.title;
	const name = typeof gelesener === 'string' ? gelesener : null;
	const eigenes = aktiveId === null ? null : gemerktesProfilLesen(aktiveId);
	if (!eigenes) return { ergebnis: 'fremdes', name };
	const { titel, ...gemerktes } = eigenes;
	return { ergebnis: 'eigenes', name: titel ?? name, ...gemerktes };
}
