import type { Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { offeneBestellungen } from './bestellung';
import { ganzOderGarNicht } from './ganzOderGarNicht';
import { letzteAenderung, mitAbstand } from './grundwert';
import { shotwertePruefen } from './korrektur';
import { mahlgradEintragen } from './mahlgrad';
import type { Betroffenes } from './mitruecken';
import { naechsteVersion } from './naechsteVersion';
import { offenePackung } from './packung';
import { rezept } from './rezept';
import {
	gespeicherteLesen,
	istVomSelbenRezept,
	rezeptversion,
	rezeptversionen,
	rezeptversionLesen,
	type Rezeptwahl
} from './rezeptversion';
import { istNieProbierterTipp } from './tipp';
import type { Entdecker } from './tippfindung';
import { offenerVorschlag } from './vorschlag';

type Eingetragener = {
	ergebnis: 'gespeichert';
	rezeptversionId: number;
	betroffene: (Omit<Betroffenes, 'von'> & { von: number | null })[];
};

export type Mahlgradansageergebnis =
	| Eingetragener
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] }
	| { ergebnis: 'gab-es-schon'; rezeptversionId: number; nummer: number; istBeste: boolean }
	| { ergebnis: 'keine-offene-packung' | 'kein-rezept' | 'gerade-aktiv' | 'wartender-tipp' };

export function mahlgradAufAnsage({
	mahlgrad,
	jetzt,
	...wahl
}: Rezeptwahl & { mahlgrad: number; jetzt: Date }): Mahlgradansageergebnis {
	const verstoesse = shotwertePruefen({ mahlgrad });
	if (verstoesse.length > 0) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse };
	return ganzOderGarNicht((): Mahlgradansageergebnis => {
		const packungId = offenePackung(wahl.bohneId);
		if (packungId === null) return { ergebnis: 'keine-offene-packung' };
		const aktive = offeneBestellungen(jetzt).find(
			(bestellung) => bestellung.zustand === 'aktiv' && istVomSelbenRezept(bestellung, wahl)
		);
		const ausgangsId =
			aktive?.packungId === packungId
				? aktive.rezeptversionId
				: naechsteVersion(wahl, jetzt)?.rezeptversion.id;
		if (ausgangsId === undefined) return { ergebnis: 'kein-rezept' };

		if (gehoertZumVersuch(mahlgrad, ausgangsId, rezept(wahl, jetzt)?.entdecker ?? null)) {
			return { ergebnis: 'wartender-tipp' };
		}

		const grundwertDavor = letzteAenderung(packungId)?.auf ?? null;
		const versionenDavor = rezeptversionen(wahl).map(({ id }) => id);
		const wartendeTipps = versionenDavor.filter(istNieProbierterTipp);
		const eingetragener = mahlgradEintragen({
			rezeptversionId: ausgangsId,
			packungId,
			vorschlagId: offenerVorschlag(packungId)?.id ?? null,
			kuerzel: wahl.kuerzel,
			mahlgrad,
			quelle: 'claude',
			jetzt
		});
		const { mahlgradAbstand } = rezeptversionLesen(ausgangsId);
		const davor = grundwertDavor === null ? null : mitAbstand(grundwertDavor, mahlgradAbstand);
		const eigenes = {
			kuerzel: wahl.kuerzel,
			getraenk: wahl.getraenk,
			von: davor,
			auf: mahlgrad
		};
		switch (eingetragener.ergebnis) {
			case 'ueberholt':
				throw new Error(`Von der Rezeptversion ${ausgangsId} aus geht kein Mahlgrad`);
			case 'unveraendert':
				return { ergebnis: 'gespeichert', rezeptversionId: ausgangsId, betroffene: [eigenes] };
			case 'eingetragen': {
				const betroffene = [eigenes, ...andereRezepte(wahl, packungId, grundwertDavor)];
				return { ergebnis: 'gespeichert', rezeptversionId: ausgangsId, betroffene };
			}
			case 'nur-dieses-rezept':
				break;
			default:
				return eingetragener satisfies never;
		}
		const { rezeptversionId } = eingetragener;
		if (wartendeTipps.includes(rezeptversionId)) return { ergebnis: 'wartender-tipp' };
		if (aktive) return { ergebnis: 'gerade-aktiv' };
		const kommtDran = naechsteVersion(wahl, jetzt)?.rezeptversion.id === rezeptversionId;
		if (versionenDavor.includes(rezeptversionId) && !kommtDran) {
			const { nummer, istBeste } = rezeptversionLesen(rezeptversionId);
			return { ergebnis: 'gab-es-schon', rezeptversionId, nummer, istBeste };
		}
		return { ergebnis: 'gespeichert', rezeptversionId, betroffene: [eigenes] };
	});
}

function gehoertZumVersuch(
	mahlgrad: number,
	ausgangsId: number,
	entdecker: Entdecker | null
): boolean {
	const istProbierbar = entdecker?.wartet === null && entdecker.rezeptversionId !== ausgangsId;
	if (!istProbierbar || entdecker.mahlgrad !== mahlgrad) return false;
	const ausgang = rezeptversion(ausgangsId);
	return mahlgrad !== ausgang?.mahlgrad && mahlgrad !== ausgang?.packung?.vorschlag?.auf;
}

function andereRezepte(
	wahl: Rezeptwahl,
	packungId: number,
	grundwertDavor: number | null
): Eingetragener['betroffene'] {
	const grundwert = letzteAenderung(packungId)?.auf;
	if (grundwert === undefined) throw new Error(`Der Packung ${packungId} fehlt ihr Mahlgrad`);
	return gespeicherteLesen('bohne_id = ? AND istBeste', wahl.bohneId)
		.filter((beste) => !istVomSelbenRezept(beste, wahl))
		.map(({ kuerzel, getraenk, mahlgradAbstand }) => ({
			kuerzel,
			getraenk,
			von: grundwertDavor === null ? null : mitAbstand(grundwertDavor, mahlgradAbstand),
			auf: mitAbstand(grundwert, mahlgradAbstand)
		}));
}
