import { lieblingseckenFinden } from './lieblingsecken';
import { steckbriefLesen } from './steckbrief';
import { geschmackskarte } from './zeugnis';

export function meinGeschmack({ kuerzel }: { kuerzel: string }) {
	const bohnen = geschmackskarte({ kuerzel });
	return {
		bohnen,
		lieblingsecken: lieblingseckenFinden(bohnen),
		steckbrief: steckbriefLesen(kuerzel)
	};
}
