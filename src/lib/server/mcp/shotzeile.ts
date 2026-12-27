import { duell, gezeigterVergleich, verlauf, type Eintrag } from '../rezeptbuch';
import { bohnenname } from '../verlaufsstand';
import type { Person } from './person';
import { versionVerlangen } from './rezeptangaben';
import { zeitpunktAlsText } from './zeit';

const NEUNZIG_TAGE = 90 * 24 * 60 * 60 * 1000;

export function vorNeunzigTagen(jetzt: Date): Date {
	return new Date(jetzt.getTime() - NEUNZIG_TAGE);
}

export function letzterShot({ kuerzel }: Person, jetzt: Date): Eintrag | null {
	return verlauf({ kuerzel, seit: vorNeunzigTagen(jetzt), hoechstens: 1 })[0] ?? null;
}

export function shotzeile(shot: Eintrag, jetzt: Date) {
	const { id, zeitpunkt, bohneId, packungId, getraenk, rezeptversionId } = shot;
	const { mahlgrad, ertrag, laufzeit, verunglueckt, auffaellig, nurVerlauf, quelle } = shot;
	return {
		id,
		zeitpunkt: zeitpunktAlsText(zeitpunkt),
		bohneId,
		bohne: bohnenname(bohneId),
		packungId,
		getraenk,
		rezeptversionId,
		nummer: versionVerlangen(rezeptversionId).nummer,
		mahlgrad,
		ertrag,
		laufzeit,
		verunglueckt,
		auffaellig,
		nurVerlauf,
		vonClaude: quelle === 'claude',
		duell: duellangaben(id, jetzt)
	};
}

function duellangaben(shotId: string, jetzt: Date) {
	const gelesenes = duell(shotId, jetzt);
	if (!gelesenes) return null;
	const { urteil, folge, zustand, zaehlt, zaehltGrund, zaehltDoch } = gelesenes;
	const vergleichsShotId = gezeigterVergleich(gelesenes);
	return { urteil, folge, zustand, zaehlt, zaehltGrund, zaehltDoch, vergleichsShotId };
}
