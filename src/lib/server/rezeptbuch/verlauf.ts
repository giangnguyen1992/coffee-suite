import type { z } from 'zod';
import { datenbank } from '../datenbank';
import { auffaelligLesen, bleibtAussenVor } from './auffaellig';
import {
	eintraegeLesen,
	GUELTIG,
	juengsteLesen,
	kurveSchema,
	OHNE_GRENZE,
	type GespeicherterShot
} from './shot';
import { jsonAusText } from './werte';
import type { Auffaellig } from './zeitregel';

export type Eintrag = GespeicherterShot & { auffaellig: Auffaellig | null };
export type Shot = Eintrag & { kurve: z.infer<typeof kurveSchema> | null };

export function shot(id: string): Shot | null {
	return mitKurve(eintraegeLesen('shot.id = ?', id)[0]);
}

export function verlauf({
	kuerzel,
	hoechstens = OHNE_GRENZE
}: { kuerzel?: string; hoechstens?: number } = {}): Eintrag[] {
	return vonPerson(kuerzel, 'shot.kein_shot = 0', hoechstens);
}

export function herausgenommene({ kuerzel }: { kuerzel?: string } = {}): Eintrag[] {
	return vonPerson(kuerzel, 'shot.kein_shot = 1');
}

export function vergleichsShot(besteRezeptversionId: number): Shot | null {
	return mitKurve(
		eintraegeLesen(`shot.rezeptversion_id = ? AND ${GUELTIG}`, besteRezeptversionId).find(
			({ id }) => !bleibtAussenVor(id)
		)
	);
}

function vonPerson(
	kuerzel: string | undefined,
	bedingung: string,
	hoechstens = OHNE_GRENZE
): Eintrag[] {
	const eintraege =
		kuerzel === undefined
			? juengsteLesen(hoechstens, bedingung)
			: juengsteLesen(hoechstens, `${bedingung} AND kuerzel = ?`, kuerzel);
	return eintraege.map(mitAuffaellig);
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
