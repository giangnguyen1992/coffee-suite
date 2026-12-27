import { z } from 'zod';
import { kalendertagVon, tageZwischen } from '#lib/datum.ts';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import { mitAbstand, zuletztGeoeffnete } from './grundwert';
import { packungLesen } from './packung';
import { rezeptversionLesen } from './rezeptversion';

const grundwerte = z.array(z.object({ auf: z.number(), geaendertAm: zeitpunktAusText }));

export interface Mahlgradstufe {
	tag: number;
	mahlgrad: number;
}

export interface Packungsverlauf {
	stufen: [Mahlgradstufe, ...Mahlgradstufe[]];
	bis: number;
}

export interface Mahlgradverlauf {
	ab: 'roestung' | 'oeffnen';
	diese: Packungsverlauf;
	vorige: Packungsverlauf | null;
}

export function mahlgradverlauf(rezeptversionId: number, jetzt: Date): Mahlgradverlauf | null {
	const { bohneId, mahlgradAbstand } = rezeptversionLesen(rezeptversionId);
	const [diese, vorige] = zuletztGeoeffnete(bohneId).map(({ packungId }) => tageLesen(packungId));
	if (!diese || diese.leer !== null) return null;

	const kenntRoestung = [diese, vorige].every((packung) => packung?.geroestet !== null);
	const lesen = ({ packungId, geroestet, geoeffnet, leer }: Packungstage): Packungsverlauf => {
		const ausgang = kenntRoestung && geroestet !== null ? geroestet : geoeffnet;
		return {
			stufen: stufenLesen(packungId, ausgang, mahlgradAbstand),
			bis: tageZwischen(ausgang, leer ?? kalendertagVon(jetzt))
		};
	};
	return {
		ab: kenntRoestung ? 'roestung' : 'oeffnen',
		diese: lesen(diese),
		vorige: vorige ? lesen(vorige) : null
	};
}

type Packungstage = ReturnType<typeof tageLesen>;

function tageLesen(packungId: number) {
	const { roestdatum, geoeffnetAm, leerAm } = packungLesen(packungId);
	if (geoeffnetAm === null) throw new Error(`Die Packung ${packungId} ist noch zu`);
	const geoeffnet = kalendertagVon(new Date(geoeffnetAm));
	return {
		packungId,
		geroestet: roestdatum !== null && roestdatum <= geoeffnet ? roestdatum : null,
		geoeffnet,
		leer: leerAm === null ? null : kalendertagVon(new Date(leerAm))
	};
}

function stufenLesen(
	packungId: number,
	ausgang: string,
	abstand: number
): Packungsverlauf['stufen'] {
	const zeilen = datenbank()
		.prepare(
			`SELECT auf, geaendert_am AS geaendertAm FROM mahlgrad_aenderung
			WHERE packung_id = ? ORDER BY geaendert_am, id`
		)
		.all(packungId);
	const letzterJeTag = new Map(
		grundwerte
			.parse(zeilen)
			.map(({ auf, geaendertAm }) => [
				tageZwischen(ausgang, kalendertagVon(geaendertAm)),
				mitAbstand(auf, abstand)
			])
	);
	const [erste, ...weitere] = [...letzterJeTag]
		.map(([tag, mahlgrad]) => ({ tag, mahlgrad }))
		.filter(({ mahlgrad }, stelle, alle) => mahlgrad !== alle[stelle - 1]?.mahlgrad);
	if (!erste) throw new Error(`Die Packung ${packungId} hat keinen Mahlgrad`);
	return [erste, ...weitere];
}
