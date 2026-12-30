import { lieblingseckenFinden } from './favoriteCorners';
import { steckbriefLesen } from './tastePortrait';
import { geschmackskarte } from './review';

export function meinGeschmack({ kuerzel }: { kuerzel: string }) {
	const bohnen = geschmackskarte({ kuerzel });
	return {
		bohnen,
		lieblingsecken: lieblingseckenFinden(bohnen),
		steckbrief: steckbriefLesen(kuerzel)
	};
}
