import { freiIn, rezeptversion, ueberblick, type Bestellung } from '../rezeptbuch';
import { aufDerMaschine } from './aufDerMaschine';
import { bohnenname, offeneBohnen } from './bohnen';
import { laufenderShot } from './laufenderShot';
import { letzteBohneId, letztesGetraenk } from './letzte';
import { mahlgradLesen } from './mahlgrad';
import { muehleLesen } from './muehle';
import { nachzutragendeVon } from './nachzutragende';
import { startquelle } from './startquelle';
import { uebertragungVon } from './uebertragung';

export type { OffeneBohne } from './bohnen';
export type Stand = ReturnType<typeof stand>;
export type Dran = NonNullable<Stand['dran']>;

export function stand(jetzt: Date) {
	const offene = offeneBohnen();
	const personen = ueberblick(jetzt).map((person) => ({
		...person,
		letztesGetraenk: letztesGetraenk(person.kuerzel),
		letzteBohneId: letzteBohneId(person.kuerzel, offene),
		nachzutragende: nachzutragendeVon(person, jetzt)
	}));
	const aktive = aktiveBestellung(jetzt);
	return {
		personen,
		offeneBohnen: offene,
		dran: aktive && dranLesen(aktive, jetzt),
		shot: laufenderShot(jetzt)
	};
}

export function aktiveBestellung(jetzt: Date) {
	for (const { name, figur, bestellungen } of ueberblick(jetzt)) {
		const aktive = bestellungen.find(({ zustand }) => zustand === 'aktiv');
		if (aktive) return { ...aktive, name, figur };
	}
	return null;
}

function dranLesen(aktive: Bestellung & { name: string }, jetzt: Date) {
	const { id, kuerzel, name, getraenk, bohneId, rezeptversionId, angetipptAm } = aktive;
	const bestellte = rezeptversion(rezeptversionId);
	const bohne = bohnenname(bohneId);
	if (!bestellte || bohne === null) throw new Error(`Der Bestellung ${id} fehlt ihr Rezept`);
	const { dosis, ertrag, temperatur } = bestellte;
	return {
		id,
		kuerzel,
		name,
		getraenk,
		bohne,
		bohneId,
		rezeptversionId,
		uebertragung: uebertragungVon(aktive),
		aufDerMaschine: aufDerMaschine(aktive),
		freiIn: freiIn(angetipptAm, jetzt),
		mahlgrad: mahlgradLesen(aktive, bestellte),
		dosis,
		ertrag,
		temperatur,
		startquelle: startquelle(bestellte, jetzt),
		muehle: muehleLesen(aktive, bestellte)
	};
}
