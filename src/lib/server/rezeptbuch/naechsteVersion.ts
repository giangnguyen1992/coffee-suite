import { offenesDuell } from './duell';
import { rezeptstandLesen } from './rezept';
import {
	angabenVon,
	juengsteRezeptversion,
	rezeptversionLesen,
	type Rezeptversion,
	type Rezeptwahl
} from './rezeptversion';
import { gibtShot, GUELTIG } from './shot';
import { istVonHand } from './vonHand';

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
	const gewaehltAm = vonHandGewaehltAm(stand.beste);
	return {
		...dranLesen(stand, gewaehltAm),
		offenesDuell: offenesDuell(stand.rezeptId, gewaehltAm, jetzt)?.shotId ?? null
	};
}

function dranLesen(
	{ rezeptId, beste, alsNaechstes, vergleich }: Rezeptstand,
	gewaehltAm: Date | null
): Dran {
	const juengste = juengsteRezeptversion(rezeptId);
	const neue =
		juengste.istBeste || (gewaehltAm && gewaehltAm >= juengste.angelegtAm) ? null : juengste;
	if (neue && istVonHand(neue) && !istUeberholt(neue, beste)) {
		return { rezeptversion: angabenVon(neue), grund: 'von-hand' };
	}

	const wurdeSeitDerWahlGetrunken =
		gewaehltAm !== null && vergleich !== null && vergleich.zeitpunkt >= gewaehltAm;
	const istGewaehlt = gewaehltAm !== null && !wurdeSeitDerWahlGetrunken;
	const dieBeste = { rezeptversion: beste, grund: istGewaehlt ? 'gewaehlt' : 'beste' } as const;
	if (alsNaechstes) {
		const { rezeptversionId, grund } = alsNaechstes;
		if (rezeptversionId === beste.id) return istGewaehlt ? dieBeste : { ...dieBeste, grund };
		if (gewaehltAm && !wurdeGetrunken(rezeptversionId, gewaehltAm)) {
			return { ...dieBeste, grund: 'gewaehlt' };
		}
		return { rezeptversion: angabenVon(rezeptversionLesen(rezeptversionId)), grund };
	}
	const wartetDerTipp =
		neue?.herkunft === 'tipp' &&
		neue.vorgaengerId === beste.id &&
		!(vergleich && vergleich.zeitpunkt >= neue.angelegtAm) &&
		!hatDuell(neue.id);
	return wartetDerTipp ? { rezeptversion: angabenVon(neue), grund: 'tipp' } : dieBeste;
}

function vonHandGewaehltAm({ zurBesten }: Rezeptversion): Date | null {
	return zurBesten?.grund === 'von-hand' ? zurBesten.gewechseltAm : null;
}

function istUeberholt(
	{ id, angelegtAm }: { id: number; angelegtAm: Date },
	beste: { id: number }
): boolean {
	return (
		gibtShot('rezeptversion_id = ? AND kein_shot = 0', id) ||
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

function hatDuell(rezeptversionId: number): boolean {
	return gibtShot(
		'rezeptversion_id = ? AND EXISTS (SELECT 1 FROM duell WHERE shot_id = shot.id)',
		rezeptversionId
	);
}
