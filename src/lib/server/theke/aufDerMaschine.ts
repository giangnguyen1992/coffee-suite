import { zuletztAufgespielt } from '../maschine';
import { rezeptversion, type Bestellung } from '../rezeptbuch';
import { bohnenname } from './bohnen';
import { istLoginUngueltig } from './uebertragung';

export type AufDerMaschine =
	| { art: 'rezept'; profil: string; rezeptversionId: number; nummer: number }
	| { art: 'andere-bohne'; profil: string; bohne: string }
	| { art: 'nichts-sicheres' };

export function aufDerMaschine(bestellung: Bestellung): AufDerMaschine {
	const aufgespieltes = zuletztAufgespielt(bestellung);
	const liegende =
		aufgespieltes?.rezeptversionId != null ? rezeptversion(aufgespieltes.rezeptversionId) : null;
	const bohne = liegende && bohnenname(liegende.bohneId);
	if (!aufgespieltes?.titel || !liegende || bohne === null) return { art: 'nichts-sicheres' };
	if (aufgespieltes.schreibenIstOffen && istLoginUngueltig(bestellung)) {
		return { art: 'nichts-sicheres' };
	}
	const { titel: profil } = aufgespieltes;
	const { id: rezeptversionId, nummer, bohneId } = liegende;
	return bohneId === bestellung.bohneId
		? { art: 'rezept', profil, rezeptversionId, nummer }
		: { art: 'andere-bohne', profil, bohne };
}
