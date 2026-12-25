import type { Stand } from './fellow';
import { rezeptversionMerken } from './gemerkt';
import { nachgeholteRezeptversion } from './offeneSchreiben';

export function nachgeholteMerken({ profile }: Stand): void {
	for (const profil of profile) {
		const rezeptversionId = nachgeholteRezeptversion(profil);
		if (rezeptversionId !== undefined) rezeptversionMerken(profil.id, rezeptversionId);
	}
}
