import {
	bestellungBeenden,
	rezeptversion,
	shot,
	shotEintragen,
	shotZuBestellung,
	type Shot
} from '../rezeptbuch';
import { istLaufender, laeuftFuer, shotBeenden } from './laufenderShot';
import { mahlgradZumNachtragen, offeneBestellung } from './nachzutragende';
import { letztePruefung, type Fremd } from './pruefung';
import { stand, type Stand } from './stand';

export type Nachtragsergebnis =
	| { ergebnis: 'gespeichert'; shotId: string }
	| { ergebnis: 'nicht-offen'; shotId: string | null }
	| { ergebnis: 'shot-laeuft' }
	| Fremd;
export type Absage =
	| { ergebnis: 'gab-keinen' }
	| { ergebnis: 'nicht-offen' }
	| { ergebnis: 'shot-laeuft' };

type Nachtrag = Pick<Shot, 'ertrag' | 'sekundenDisplay'> & {
	bestellungId: number;
	shotId: string;
	jetzt: Date;
};

export async function nachtragen(
	nachtrag: Nachtrag
): Promise<Nachtragsergebnis & { stand: Stand }> {
	const ergebnis = await eintragen(nachtrag);
	return { ...ergebnis, stand: stand(nachtrag.jetzt) };
}

export function gabKeinen(abgesagte: {
	bestellungId: number;
	jetzt: Date;
}): Absage & { stand: Stand } {
	return { ...absagen(abgesagte), stand: stand(abgesagte.jetzt) };
}

function absagen(abgesagte: { bestellungId: number; jetzt: Date }): Absage {
	const { bestellungId, jetzt } = abgesagte;
	if (laeuftFuer(bestellungId, jetzt)) return { ergebnis: 'shot-laeuft' };
	if (!offeneBestellung(bestellungId, jetzt)) return { ergebnis: 'nicht-offen' };
	bestellungBeenden(abgesagte);
	return { ergebnis: 'gab-keinen' };
}

async function eintragen({
	bestellungId,
	shotId,
	ertrag,
	sekundenDisplay,
	jetzt
}: Nachtrag): Promise<Nachtragsergebnis> {
	const pruefung = await letztePruefung(bestellungId);
	if (shot(shotId)?.werteVon === 'hand') return { ergebnis: 'gespeichert', shotId };
	if (laeuftFuer(bestellungId, jetzt) && !istLaufender(shotId)) return { ergebnis: 'shot-laeuft' };
	shotBeenden(shotId);

	const bestellung = offeneBestellung(bestellungId, jetzt);
	if (pruefung?.ergebnis === 'fremd') {
		if (bestellung) bestellungBeenden({ bestellungId, jetzt });
		return pruefung;
	}
	const bestellte = bestellung && rezeptversion(bestellung.rezeptversionId);
	const mahlgrad = bestellung && mahlgradZumNachtragen(bestellung, jetzt);
	if (!bestellte || typeof mahlgrad !== 'number') return nichtOffen(bestellungId);
	const { rezeptversionId, packungId, zustand } = bestellung;
	const { ergebnis } = shotEintragen({
		id: shotId,
		bestellungId,
		rezeptversionId,
		packungId,
		zeitpunkt: zustand === 'aktiv' ? jetzt : bestellung.angetipptAm,
		mahlgrad,
		dosis: bestellte.dosis,
		ertrag,
		laufzeit: null,
		sekundenDisplay,
		werteVon: 'hand',
		kurve: null,
		quelle: 'app',
		jetzt
	});
	return ergebnis === 'gespeichert' ? { ergebnis, shotId } : nichtOffen(bestellungId);
}

function nichtOffen(bestellungId: number) {
	return { ergebnis: 'nicht-offen' as const, shotId: shotZuBestellung(bestellungId) };
}
