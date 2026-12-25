import { freiIn, rezeptversion, ueberblick, type Bestellung } from '../rezeptbuch';
import { bohnenname, offeneBohnen } from './bohnen';
import { letzteBohneId, letztesGetraenk } from './letzte';
import { startquelle } from './startquelle';
import { uebertragungVon } from './uebertragung';

export type { OffeneBohne } from './bohnen';
export type Stand = ReturnType<typeof stand>;
export type Dran = NonNullable<Stand['dran']>;

type Mahlgradangabe =
	| { art: 'eingetragen'; wert: number }
	| { art: 'vorschlag'; wert: number }
	| { art: 'packung-leer' | 'fehlt' };

export function stand(jetzt: Date) {
	const offene = offeneBohnen();
	const personen = ueberblick(jetzt).map((person) => ({
		...person,
		letztesGetraenk: letztesGetraenk(person.kuerzel),
		letzteBohneId: letzteBohneId(person.kuerzel, offene)
	}));
	const aktive = aktiveBestellung(jetzt);
	return { personen, offeneBohnen: offene, dran: aktive && dranLesen(aktive, jetzt) };
}

export function aktiveBestellung(jetzt: Date): (Bestellung & { name: string }) | null {
	for (const { name, bestellungen } of ueberblick(jetzt)) {
		const aktive = bestellungen.find(({ zustand }) => zustand === 'aktiv');
		if (aktive) return { ...aktive, name };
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
		uebertragung: uebertragungVon(aktive),
		freiIn: freiIn(angetipptAm, jetzt),
		mahlgrad: mahlgradLesen(aktive, bestellte),
		dosis,
		ertrag,
		temperatur,
		startquelle: startquelle(bestellte, jetzt)
	};
}

function mahlgradLesen(
	{ packungId }: Bestellung,
	{ packung }: NonNullable<ReturnType<typeof rezeptversion>>
): Mahlgradangabe {
	if (packung?.id !== packungId) return { art: 'packung-leer' };
	const { letzteAenderung, ersterMahlgrad } = packung;
	if (letzteAenderung) return { art: 'eingetragen', wert: letzteAenderung.auf };
	return ersterMahlgrad ? { art: 'vorschlag', wert: ersterMahlgrad.mahlgrad } : { art: 'fehlt' };
}
