import { freiIn, ueberblick, type Bestellung, type Person } from '../rezeptbuch';
import { bohnenname } from './bohnen';
import { laeuftFuer } from './laufenderShot';
import { mahlgradWaehrend } from './mahlgradWaehrend';
import { istNieBestaetigt } from './uebertragung';

export type Nachzutragende = ReturnType<typeof nachzutragendeVon>[number];

export function offeneBestellung(id: number, jetzt: Date): Bestellung | undefined {
	return ueberblick(jetzt)
		.flatMap(({ bestellungen }) => bestellungen)
		.find((bestellung) => bestellung.id === id);
}

export function mahlgradZumNachtragen(bestellung: Bestellung, jetzt: Date): number | null {
	return istNieBestaetigt(bestellung) ? null : mahlgradWaehrend(bestellung, jetzt);
}

export function nachzutragendeVon({ bestellungen }: Person, jetzt: Date) {
	return bestellungen
		.filter(
			(bestellung) =>
				freiIn(bestellung.angetipptAm, jetzt) <= 0 &&
				!laeuftFuer(bestellung.id, jetzt) &&
				mahlgradZumNachtragen(bestellung, jetzt) !== null
		)
		.map(({ id, getraenk, bohneId, angetipptAm }) => ({
			bestellungId: id,
			getraenk,
			bohne: bohnenname(bohneId),
			angetipptAm
		}));
}
