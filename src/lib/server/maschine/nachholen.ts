import type { Stand } from './fellow';
import { bestaetigtesMerken } from './gemerkt';
import { nachgeholtesSchreiben } from './offeneSchreiben';

export function nachgeholteMerken({ profile }: Stand): void {
	for (const profil of profile) {
		const schreiben = nachgeholtesSchreiben(profil);
		if (schreiben) bestaetigtesMerken(profil.id, schreiben);
	}
}
