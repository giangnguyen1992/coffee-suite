import { duell, fristbeginn, rezept, verlauf, type Eintrag } from './rezeptbuch';

export type Shothinweis =
	| { art: 'verunglueckt' }
	| { art: 'auffaellig'; richtung: Eintrag['auffaellig']; kannDochZaehlen: boolean };

const MEHR_TRINKT_NIEMAND_IN_DER_FRIST = 40;

export function shothinweis(
	{ id, kuerzel }: Pick<Eintrag, 'id' | 'kuerzel'>,
	jetzt: Date
): Shothinweis | null {
	return shothinweise(kuerzel, jetzt).find(({ shot }) => shot.id === id)?.hinweis ?? null;
}

export function shothinweise(
	kuerzel: string,
	jetzt: Date
): { shot: Eintrag; hinweis: Shothinweis }[] {
	const juengste = verlauf({ kuerzel, hoechstens: MEHR_TRINKT_NIEMAND_IN_DER_FRIST })
		.filter(({ zeitpunkt }) => zeitpunkt >= fristbeginn(jetzt))
		.filter(
			(shot, stelle, alle) => alle.findIndex((eine) => istSelbesRezept(eine, shot)) === stelle
		);
	return juengste.flatMap((shot) => {
		const hinweis = hinweisZu(shot, jetzt);
		return hinweis ? [{ shot, hinweis }] : [];
	});
}

export function istSelbesRezept(
	eines: Pick<Eintrag, 'bohneId' | 'getraenk'>,
	anderes: Pick<Eintrag, 'bohneId' | 'getraenk'>
): boolean {
	return eines.bohneId === anderes.bohneId && eines.getraenk === anderes.getraenk;
}

function hinweisZu(shot: Eintrag, jetzt: Date): Shothinweis | null {
	if (shot.verunglueckt) return rezept(shot, jetzt)?.packung ? { art: 'verunglueckt' } : null;
	const seinDuell = duell(shot.id, jetzt);
	const kannDochZaehlen = seinDuell?.zustand === 'auffaellig';
	const istAuffaellig = shot.auffaellig !== null && !seinDuell?.zaehltDoch;
	if (!kannDochZaehlen && !istAuffaellig) return null;
	return { art: 'auffaellig', richtung: shot.auffaellig, kannDochZaehlen };
}
