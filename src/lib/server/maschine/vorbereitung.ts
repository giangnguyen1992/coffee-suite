import { datenbank } from '../datenbank';
import { fellowIdMerken, personIdLesen } from './gemerkt';

export function milchprofilAnlegen({
	kuerzel,
	fellowId,
	rezeptversionId,
	jetzt
}: {
	kuerzel: string;
	fellowId: string;
	rezeptversionId: number;
	jetzt: Date;
}): void {
	const platz = { personId: personIdLesen(kuerzel), getraenk: 'milchgetraenk' } as const;
	fellowIdMerken(platz, fellowId, jetzt);
	rezeptversionUnterschieben(fellowId, rezeptversionId);
}

export function rezeptversionUnterschieben(fellowId: string, rezeptversionId: number): void {
	datenbank()
		.prepare('UPDATE fellow_profil SET rezeptversion_id = ? WHERE fellow_id = ?')
		.run(rezeptversionId, fellowId);
}
