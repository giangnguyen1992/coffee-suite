import { aufspielen, type Aufspielergebnis } from '../maschine';
import { bestellen, rezeptversion, type Bestellung, type Getraenk } from '../rezeptbuch';
import { bohnenname, offeneBohnen } from './bohnen';
import { laufenderShot } from './laufenderShot';
import { pruefungAufheben } from './pruefung';
import { aktiveBestellung, stand, type Stand } from './stand';
import {
	hatSelbeBestellungUndSelbeVersion,
	uebertragungBeenden,
	uebertragungBeginnen
} from './uebertragung';

export type Tippergebnis =
	| { ergebnis: 'besetzt'; bestellung: Bestellung }
	| {
			ergebnis: Aufspielergebnis['ergebnis'] | 'keine-offene-packung' | 'abgeloest' | 'shot-laeuft';
	  };

type Tipp = {
	kuerzel: string;
	getraenk: Getraenk;
	bohneId: number;
	rezeptversionId?: number;
	uebernehmen?: number;
	jetzt: Date;
};

export async function antippen(tipp: Tipp): Promise<Tippergebnis & { stand: Stand }> {
	const ergebnis = await bestellenUndAufspielen(tipp);
	return { ...ergebnis, stand: stand(tipp.jetzt) };
}

async function bestellenUndAufspielen({ uebernehmen, ...tipp }: Tipp): Promise<Tippergebnis> {
	const { kuerzel, getraenk, bohneId, jetzt } = tipp;
	if (laufenderShot(jetzt)) return { ergebnis: 'shot-laeuft' };
	const bohne = offeneBohnen().find(({ id }) => id === bohneId);
	if (!bohne) return { ergebnis: 'keine-offene-packung' };
	const gibtAb = aktiveBestellung(jetzt)?.id === uebernehmen;
	const versuch = bestellen({ ...tipp, uebernehmen: gibtAb ? uebernehmen : undefined });
	if (versuch.ergebnis === 'keine-offene-packung') return versuch;
	const { bestellung } = versuch;
	if (versuch.ergebnis === 'besetzt') return { ergebnis: 'besetzt', bestellung };

	const bestellte = rezeptversion(bestellung.rezeptversionId);
	if (!bestellte) throw new Error(`Der Bestellung ${bestellung.id} fehlt ihr Rezept`);
	uebertragungBeginnen(bestellung, jetzt);
	try {
		const eingabe = { kuerzel, getraenk, bohne: bohne.name, rezeptversion: bestellte, jetzt };
		const laeuftShot = () => laufenderShot(jetzt) !== null;
		const { ergebnis } = await aufspielen({ ...eingabe, laeuftShot });
		uebertragungBeenden(bestellung, ergebnis === 'shot-laeuft' ? 'ungewiss' : ergebnis);
		if (ergebnis === 'aktiv') pruefungAufheben(bestellung);
		if (bohnenname(bohneId) === null) return { ergebnis: 'keine-offene-packung' };
		const aktive = aktiveBestellung(jetzt);
		return {
			ergebnis:
				aktive && hatSelbeBestellungUndSelbeVersion(aktive, bestellung) ? ergebnis : 'abgeloest'
		};
	} catch (fehler) {
		uebertragungBeenden(bestellung, 'ungewiss');
		if (bohnenname(bohneId) === null) return { ergebnis: 'keine-offene-packung' };
		throw fehler;
	}
}
