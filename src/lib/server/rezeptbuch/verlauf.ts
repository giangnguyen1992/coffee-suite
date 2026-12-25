import type { z } from 'zod';
import { datenbank } from '../datenbank';
import { auffaelligLesen, bleibtAussenVor } from './auffaellig';
import { eintraegeLesen, GUELTIG, kurveSchema, type GespeicherterShot } from './shot';
import { jsonAusText } from './werte';
import type { Auffaellig } from './zeitregel';

export type Eintrag = GespeicherterShot & { auffaellig: Auffaellig | null };
export type Shot = Eintrag & { kurve: z.infer<typeof kurveSchema> | null };

export function shot(id: string): Shot | null {
	return mitKurve(eintraegeLesen('shot.id = ?', id)[0]);
}

export function verlauf(): Eintrag[] {
	return eintraegeLesen('shot.kein_shot = 0').map(mitAuffaellig);
}

export function vergleichsShot(besteRezeptversionId: number): Shot | null {
	return mitKurve(
		eintraegeLesen(`shot.rezeptversion_id = ? AND ${GUELTIG}`, besteRezeptversionId).find(
			({ id }) => !bleibtAussenVor(id)
		)
	);
}

function mitAuffaellig(gespeicherter: GespeicherterShot): Eintrag {
	return { ...gespeicherter, auffaellig: auffaelligLesen(gespeicherter.id) };
}

function mitKurve(gespeicherter: GespeicherterShot | undefined): Shot | null {
	if (!gespeicherter) return null;
	const punkte = datenbank()
		.prepare('SELECT punkte FROM kurve WHERE shot_id = ?')
		.pluck()
		.get(gespeicherter.id);
	return {
		...mitAuffaellig(gespeicherter),
		kurve: punkte === undefined ? null : jsonAusText(kurveSchema).parse(punkte)
	};
}
