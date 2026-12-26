import { offenesDuell } from './duell';
import { rezeptstandLesen } from './rezept';
import {
	angabenVon,
	juengsteOhneClaudesTipps,
	rezeptversionLesen,
	type Rezeptversion,
	type Rezeptwahl
} from './rezeptversion';
import { gibtShot, GUELTIG } from './shot';
import { istVonHand } from './vonHand';
import { zuletztVonHandGewaehlt } from './wechsel';

type Rezeptstand = NonNullable<ReturnType<typeof rezeptstandLesen>>;

interface Dran {
	rezeptversion: Rezeptversion;
	grund:
		| 'von-hand'
		| 'gewaehlt'
		| 'tipp'
		| 'beste'
		| NonNullable<Rezeptstand['alsNaechstes']>['grund'];
}

export function naechsteVersion(wahl: Rezeptwahl, jetzt: Date) {
	const stand = rezeptstandLesen(wahl, jetzt);
	if (!stand) return null;
	const gewaehltAm = zuletztVonHandGewaehlt(stand.rezeptId);
	return {
		...dranLesen(stand, gewaehltAm),
		offenesDuell: offenesDuell(stand.rezeptId, gewaehltAm, jetzt)?.shotId ?? null
	};
}

function dranLesen(
	{ rezeptId, beste, alsNaechstes, vergleich }: Rezeptstand,
	gewaehltAm: Date | null
): Dran {
	const juengste = juengsteOhneClaudesTipps(rezeptId);
	const neue =
		juengste.istBeste || (gewaehltAm && gewaehltAm >= juengste.angelegtAm) ? null : juengste;
	if (neue && istVonHand(neue) && !istUeberholt(neue, beste)) {
		return { rezeptversion: angabenVon(neue), grund: 'von-hand' };
	}

	const istGewaehlt = gewaehltAm !== null && beste.zurBesten?.grund === 'von-hand';
	const wartetSeitDerWahl = istGewaehlt && !(vergleich && vergleich.zeitpunkt >= gewaehltAm);
	if (alsNaechstes) {
		const { rezeptversionId, grund } = alsNaechstes;
		if (rezeptversionId === beste.id) {
			return { rezeptversion: beste, grund: wartetSeitDerWahl ? 'gewaehlt' : grund };
		}
		if (gewaehltAm && !wurdeGetrunken(rezeptversionId, gewaehltAm)) {
			return { rezeptversion: beste, grund: istGewaehlt ? 'gewaehlt' : 'beste' };
		}
		return { rezeptversion: angabenVon(rezeptversionLesen(rezeptversionId)), grund };
	}
	const wartetDerTipp =
		neue?.herkunft === 'tipp' &&
		neue.vorgaengerId === beste.id &&
		!(vergleich && vergleich.zeitpunkt >= neue.angelegtAm) &&
		!hatGueltigesDuell(neue.id);
	if (wartetDerTipp) return { rezeptversion: angabenVon(neue), grund: 'tipp' };
	return { rezeptversion: beste, grund: wartetSeitDerWahl ? 'gewaehlt' : 'beste' };
}

function istUeberholt(
	{ id, angelegtAm }: { id: number; angelegtAm: Date },
	beste: { id: number }
): boolean {
	return (
		hatGueltigesDuell(id) ||
		gibtShot(
			'rezeptversion_id = ? AND nur_verlauf = 1 AND kein_shot = 0 AND verunglueckt = 0',
			id
		) ||
		gibtShot(
			`rezeptversion_id = ? AND zeitpunkt >= ? AND ${GUELTIG}`,
			beste.id,
			angelegtAm.toISOString()
		)
	);
}

function wurdeGetrunken(rezeptversionId: number, seit: Date): boolean {
	return gibtShot(
		'rezeptversion_id = ? AND zeitpunkt >= ? AND kein_shot = 0',
		rezeptversionId,
		seit.toISOString()
	);
}

function hatGueltigesDuell(rezeptversionId: number): boolean {
	return gibtShot(
		`rezeptversion_id = ? AND ${GUELTIG}
			AND EXISTS (SELECT 1 FROM duell WHERE shot_id = shot.id)`,
		rezeptversionId
	);
}
