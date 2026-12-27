import { duell } from './duell';
import { fristbeginn } from './fristen';
import { offenePackung } from './packung';
import { eintraegeLesen, UEBERHOLT } from './shot';
import type { Rezeptwahl } from './rezeptversion';
import { mitAuffaellig, type Eintrag } from './verlauf';
import { wirdAngeboten } from './weggefallen';

export type Shothinweis =
	| { art: 'verunglueckt' }
	| { art: 'auffaellig'; richtung: Eintrag['auffaellig']; kannDochZaehlen: boolean };

export function shothinweis({ id }: Pick<Eintrag, 'id'>, jetzt: Date): Shothinweis | null {
	return hinweiseLesen('shot.id = ?', id, jetzt)[0]?.hinweis ?? null;
}

export function shothinweise(
	kuerzel: string,
	jetzt: Date
): { shot: Eintrag & Rezeptwahl; hinweis: Shothinweis }[] {
	return hinweiseLesen('kuerzel = ?', kuerzel, jetzt);
}

function hinweiseLesen(bedingung: string, wert: string, jetzt: Date) {
	return eintraegeLesen(
		`${bedingung} AND shot.zeitpunkt >= ? AND shot.kein_shot = 0 AND NOT ${UEBERHOLT}`,
		wert,
		fristbeginn(jetzt).toISOString()
	).flatMap((gelesener) => {
		const shot = mitAuffaellig(gelesener);
		if (!wirdAngeboten(shot)) return [];
		const hinweis = hinweisZu(shot, jetzt);
		return hinweis ? [{ shot, hinweis }] : [];
	});
}

function hinweisZu(shot: Eintrag, jetzt: Date): Shothinweis | null {
	if (shot.verunglueckt) {
		return offenePackung(shot.bohneId) === null ? null : { art: 'verunglueckt' };
	}
	const seinDuell = duell(shot.id, jetzt);
	const kannDochZaehlen = seinDuell?.zustand === 'auffaellig';
	const istAuffaellig = shot.auffaellig !== null && !seinDuell?.zaehltDoch;
	if (!kannDochZaehlen && !istAuffaellig) return null;
	return { art: 'auffaellig', richtung: shot.auffaellig, kannDochZaehlen };
}
