import { titelAmDisplay, zuletztAufgespielt } from '../maschine';
import { freiIn, rezeptversion, ueberblick } from '../rezeptbuch';
import { aufDerMaschine } from './aufDerMaschine';
import { bohnenname, offeneBohnen } from './bohnen';
import { laufenderShot } from './laufenderShot';
import { letzteBohneId, letztesGetraenk } from './letzte';
import { eingetragenerMahlgrad, mahlgradLesen } from './mahlgrad';
import { muehleLesen } from './muehle';
import { nachzutragendeVon } from './nachzutragende';
import { naechsteVersionen, notzettelFuer } from './notzettel';
import { shotangaben, type Shotangaben } from './shotangaben';
import { startquelle } from './startquelle';
import { uebertragungVon } from './uebertragung';

export type { OffeneBohne } from './bohnen';
export type Stand = ReturnType<typeof stand>;
export type Dran = NonNullable<Stand['dran']>;
export type AktiveBestellung = NonNullable<ReturnType<typeof aktiveBestellung>>;

export function stand(jetzt: Date) {
	const offene = offeneBohnen();
	const alle = ueberblick(jetzt);
	const personen = alle.map((person) => ({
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
		shot: laufenderShot(jetzt),
		notzettel: alle.map(notzettelFuer),
		naechsteVersionen: naechsteVersionen(alle, offene, jetzt)
	};
}

export function aktiveBestellung(jetzt: Date) {
	for (const { name, figur, bestellungen } of ueberblick(jetzt)) {
		const aktive = bestellungen.find(({ zustand }) => zustand === 'aktiv');
		if (aktive) return { ...aktive, name, figur };
	}
	return null;
}

function dranLesen(aktive: AktiveBestellung, jetzt: Date) {
	const { id, kuerzel, name, getraenk, bohneId, rezeptversionId, angetipptAm } = aktive;
	const bestellte = rezeptversion(rezeptversionId);
	const bohne = bohnenname(bohneId);
	if (!bestellte || bohne === null) throw new Error(`Der Bestellung ${id} fehlt ihr Rezept`);
	const { nummer, dosis, ertrag, temperatur } = bestellte;
	const uebertragung = uebertragungVon(aktive);
	const mahlgrad = mahlgradLesen(aktive, bestellte);
	const istBereit = uebertragung === 'aktiv' || uebertragung === 'ohne-uebertragen';
	const eingetragener = istBereit ? eingetragenerMahlgrad(mahlgrad) : null;
	const angaben: Shotangaben | null =
		eingetragener === null
			? null
			: { ...shotangaben(aktive, bestellte, eingetragener), vergleich: null };
	return {
		id,
		kuerzel,
		name,
		getraenk,
		bohne,
		bohneId,
		rezeptversionId,
		nummer,
		uebertragung,
		profil: titelAmDisplay(aktive),
		aufDerMaschine: aufDerMaschine(aktive),
		schreibenIstOffen: zuletztAufgespielt(aktive)?.schreibenIstOffen ?? false,
		freiIn: freiIn(angetipptAm, jetzt),
		mahlgrad,
		dosis,
		ertrag,
		temperatur,
		startquelle: startquelle(bestellte, jetzt),
		muehle: muehleLesen(aktive, bestellte),
		angaben
	};
}
