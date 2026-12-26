import { z } from 'zod';
import { datenbank } from '../datenbank';
import { auffaelligLesen, bleibtAussenVor } from './auffaellig';
import {
	eintraegeLesen,
	GUELTIG,
	juengsteLesen,
	kurveSchema,
	OHNE_GRENZE,
	shotVerlangen,
	type GespeicherterShot
} from './shot';
import { jsonAusText } from './werte';
import type { Auffaellig } from './zeitregel';

export type Eintrag = GespeicherterShot & { auffaellig: Auffaellig | null };
export type Verlaufsfilter = { kuerzel?: string; bohneId?: number };
export type Shot = Eintrag & { kurve: z.infer<typeof kurveSchema> | null };

export function shot(id: string): Shot | null {
	return mitKurve(eintraegeLesen('shot.id = ?', id)[0]);
}

export function shotZuBestellung(bestellungId: number): string | null {
	return eintraegeLesen('bestellung_id = ?', bestellungId)[0]?.id ?? null;
}

export function verlauf({
	hoechstens,
	...filter
}: Verlaufsfilter & { hoechstens?: number } = {}): Eintrag[] {
	return gefilterte(filter, 'shot.kein_shot = 0', hoechstens);
}

export function herausgenommene(filter: Verlaufsfilter = {}): Eintrag[] {
	return gefilterte(filter, 'shot.kein_shot = 1');
}

export function juengsterVergleichbarer(besteRezeptversionId: number): GespeicherterShot | null {
	const ids = z.array(z.string()).parse(
		datenbank()
			.prepare(
				`SELECT id FROM shot WHERE rezeptversion_id = ? AND ${GUELTIG}
				ORDER BY zeitpunkt DESC, rowid DESC`
			)
			.pluck()
			.all(besteRezeptversionId)
	);
	const juengster = ids.find((id) => !bleibtAussenVor(id));
	return juengster === undefined ? null : shotVerlangen(juengster);
}

function gefilterte(
	{ kuerzel, bohneId }: Verlaufsfilter,
	bedingung: string,
	hoechstens = OHNE_GRENZE
): Eintrag[] {
	const bedingungen = [bedingung];
	const werte: (string | number)[] = [];
	if (kuerzel !== undefined) {
		bedingungen.push('kuerzel = ?');
		werte.push(kuerzel);
	}
	if (bohneId !== undefined) {
		bedingungen.push('bohne_id = ?');
		werte.push(bohneId);
	}
	return juengsteLesen(hoechstens, bedingungen.join(' AND '), ...werte).map(mitAuffaellig);
}

export function mitAuffaellig(gespeicherter: GespeicherterShot): Eintrag {
	return { ...gespeicherter, auffaellig: auffaelligLesen(gespeicherter.id) };
}

export function mitKurve(gespeicherter: GespeicherterShot | null | undefined): Shot | null {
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
