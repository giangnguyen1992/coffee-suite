import { z } from 'zod';
import { SHOTWERTE } from '#lib/shotwerte.ts';
import { datenbank } from '../datenbank';
import { quelleSchema, type Quelle } from '../datenbank/spalten';
import { aenderungVerlangen, grundwertAendern, letzteAenderung, mitAbstand } from './grundwert';
import { einmahlen, geoeffnetePackung, packungLesen } from './packung';
import { personVerlangen } from './person';
import { rezeptversionLesen } from './rezeptversion';
import { istNieProbierterVersuch } from './tipp';
import { ueblicheLaufzeitSetzen } from './ueblicheLaufzeit';
import { vonHandAnlegen } from './vonHand';
import { offenenBeenden, offenerVorschlag, vorschlagVerlangen } from './vorschlag';
import { wirdAngeboten } from './weggefallen';

const { von, bis, schritt } = SHOTWERTE.mahlgrad;
const mahlgradSchema = z.number().min(von).max(bis).multipleOf(schritt);
const antwortSchema = z.enum(['annehmen', 'passt-so']);

export type Mahlgradergebnis =
	| { ergebnis: 'eingetragen' | 'unveraendert' | 'ueberholt' }
	| { ergebnis: 'nur-dieses-rezept'; rezeptversionId: number };

export function mahlgradEintragen(eingabe: {
	rezeptversionId: number;
	packungId: number;
	vorschlagId: number | null;
	kuerzel: string;
	mahlgrad: number;
	quelle: Quelle;
	jetzt: Date;
}): Mahlgradergebnis {
	const { rezeptversionId, packungId, vorschlagId, kuerzel, jetzt } = eingabe;
	const mahlgrad = mahlgradSchema.parse(eingabe.mahlgrad);
	const quelle = quelleSchema.parse(eingabe.quelle);
	return datenbank()
		.transaction((): Mahlgradergebnis => {
			personVerlangen(kuerzel);
			const eingestellte = rezeptversionLesen(rezeptversionId);
			const { bohneId, dosis, mahlgradAbstand } = eingestellte;
			const { eingemahlenAm, leerAm } = geoeffnetePackung(packungId, bohneId);
			if (vorschlagId !== null) vorschlagVerlangen(vorschlagId);

			const vorschlag = offenerVorschlag(packungId);
			const istVeraltet =
				!wirdAngeboten(eingestellte) || leerAm !== null || vorschlagId !== (vorschlag?.id ?? null);
			if (istVeraltet || istNieProbierterVersuch(rezeptversionId)) {
				return { ergebnis: 'ueberholt' };
			}
			const letzte = letzteAenderung(packungId);
			if (letzte && mitAbstand(letzte.auf, mahlgradAbstand) === mahlgrad) {
				return { ergebnis: 'unveraendert' };
			}
			const giltNurHier = eingestellte.istVersuch || (!vorschlag && eingemahlenAm !== null);
			if (letzte && giltNurHier) {
				const eigene = vonHandAnlegen(
					eingestellte,
					{
						dosis,
						mahlgradAbstand: mitAbstand(mahlgrad, -letzte.auf),
						herkunft: quelle === 'claude' ? 'von-hand-claude' : 'von-hand'
					},
					jetzt
				);
				return { ergebnis: 'nur-dieses-rezept', rezeptversionId: eigene.rezeptversionId };
			}
			grundwertAendern({
				packungId,
				auf: mitAbstand(mahlgrad, -mahlgradAbstand),
				kuerzel,
				quelle,
				grund: !letzte ? 'erster' : vorschlag ? 'vorschlag' : 'einmahlen',
				shotId: vorschlag?.shotId ?? null,
				jetzt
			});
			return { ergebnis: 'eingetragen' };
		})
		.immediate();
}

export function mahlgradZurueck({
	aenderungId,
	kuerzel,
	jetzt
}: {
	aenderungId: number;
	kuerzel: string;
	jetzt: Date;
}): 'zurueckgestellt' | 'ueberholt' {
	return datenbank()
		.transaction(() => {
			personVerlangen(kuerzel);
			const { packungId, von, grund } = aenderungVerlangen(aenderungId);
			if (von === null || grund === 'neue-packung') {
				throw new Error(`Vor der Änderung ${aenderungId} (${grund}) hatte die Packung keinen Wert`);
			}
			if (!istStand(aenderungId, packungId)) return 'ueberholt';
			grundwertAendern({
				packungId,
				auf: von,
				kuerzel,
				quelle: 'app',
				grund: 'zurueck',
				shotId: null,
				jetzt
			});
			return 'zurueckgestellt';
		})
		.immediate();
}

export function mitrueckenBeantworten(eingabe: {
	aenderungId: number;
	vorschlagId: number | null;
	antwort: 'annehmen' | 'passt-so';
	kuerzel: string;
	jetzt: Date;
}): 'beantwortet' | 'ueberholt' {
	const { aenderungId, vorschlagId, kuerzel, jetzt } = eingabe;
	const antwort = antwortSchema.parse(eingabe.antwort);
	return datenbank()
		.transaction(() => {
			personVerlangen(kuerzel);
			const { packungId, auf: grundwert } = aenderungVerlangen(aenderungId);
			if (vorschlagId !== null) vorschlagVerlangen(vorschlagId);
			else if (antwort === 'annehmen') throw new Error('Ohne Vorschlag gibt es nichts anzunehmen');

			const vorschlag = offenerVorschlag(packungId);
			if (!istStand(aenderungId, packungId) || vorschlagId !== (vorschlag?.id ?? null)) {
				return 'ueberholt';
			}
			if (vorschlag && antwort === 'annehmen') {
				grundwertAendern({
					packungId,
					auf: mitAbstand(grundwert, vorschlag.striche),
					kuerzel,
					quelle: 'app',
					grund: 'vorschlag',
					shotId: vorschlag.shotId,
					jetzt
				});
				return 'beantwortet';
			}
			const eingemahlen = packungLesen(packungId).eingemahlenAm !== null;
			if (!vorschlag && eingemahlen) return 'ueberholt';
			const shotId = vorschlag?.shotId ?? null;
			offenenBeenden(packungId, 'abgelehnt');
			if (shotId !== null) ueblicheLaufzeitSetzen(shotId, 'passt-so', jetzt);
			if (!eingemahlen) einmahlen({ packungId, grund: 'passt-so', shotId, jetzt });
			return 'beantwortet';
		})
		.immediate();
}

function istStand(aenderungId: number, packungId: number): boolean {
	return packungLesen(packungId).leerAm === null && letzteAenderung(packungId)?.id === aenderungId;
}
