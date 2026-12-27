import { z } from 'zod';
import { grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { istErlaubterWert, SHOTWERTE } from '#lib/shotwerte.ts';
import { datenbank } from '../datenbank';
import { begruendungSchema, istZuLang } from './begruendung';
import { fristbeginn } from './fristen';
import { mitAbstand } from './grundwert';
import { eingestelltePackung } from './mitruecken';
import { befragbareLesen } from './regler';
import { rezept } from './rezept';
import { rezeptversionLesen, type Rezeptwahl } from './rezeptversion';
import { rezeptversionAnlegen, rezeptversionEinfuegen } from './rezeptversionAnlegen';
import { stehenderTippVonClaude } from './tippfindung';
import { istGleich } from './tippregel';
import { druckverlaufAngabeSchema, type Druckverlauf } from './werte';

const claudesWerte = z.strictObject({
	dosis: z.number().optional(),
	verhaeltnis: z.number().optional(),
	temperatur: z.number().optional(),
	druckverlauf: druckverlaufAngabeSchema.optional(),
	mahlgrad: z.number().optional(),
	begruendung: begruendungSchema
});

const VERWEISE = [
	['shot', 'rezeptversion_id'],
	['bestellung', 'rezeptversion_id'],
	['beste_wechsel', 'rezeptversion_id'],
	['fellow_profil', 'rezeptversion_id'],
	['rezeptversion', 'vorgaenger_id'],
	['rezept', 'start_rezeptversion_id']
] as const;

const NIE_PROBIERT = VERWEISE.map(
	([tabelle, spalte]) => `@id NOT IN (SELECT ${spalte} FROM ${tabelle} WHERE ${spalte} IS NOT NULL)`
).join(' AND ');

type Antwort = Rezeptwahl & { kennung: string; jetzt: Date };

export type Annahmeergebnis =
	| { ergebnis: 'angenommen'; rezeptversionId: number }
	| { ergebnis: 'ueberholt' };

export type Ablageergebnis =
	| { ergebnis: 'gespeichert'; rezeptversionId: number }
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] }
	| { ergebnis: 'wie-die-beste' | 'kein-mahlgrad' | 'begruendung-zu-lang' };

export function tippAnnehmen({ kennung, jetzt, ...wahl }: Antwort): Annahmeergebnis {
	return datenbank()
		.transaction((): Annahmeergebnis => {
			const { beste, tipp } = angebotLesen(wahl, jetzt);
			if (tipp?.kennung !== kennung) return { ergebnis: 'ueberholt' };
			if (tipp.von === 'claude') {
				return { ergebnis: 'angenommen', rezeptversionId: tipp.rezeptversionId };
			}
			const { verhaeltnis, temperatur, grund: begruendung } = tipp;
			const { rezeptversionId } = rezeptversionAnlegen({
				vorgaengerId: beste.id,
				verhaeltnis,
				temperatur,
				herkunft: 'tipp',
				begruendung,
				jetzt
			});
			return { ergebnis: 'angenommen', rezeptversionId };
		})
		.immediate();
}

export function tippAblehnen({ kennung, jetzt, ...wahl }: Antwort): 'abgelehnt' | 'ueberholt' {
	return datenbank()
		.transaction(() => {
			const { tipp } = angebotLesen(wahl, jetzt);
			if (tipp?.kennung !== kennung) return 'ueberholt';
			if (tipp.von === 'claude') {
				datenbank()
					.prepare('UPDATE rezeptversion SET abgelehnt_am = ? WHERE id = ?')
					.run(jetzt.toISOString(), tipp.rezeptversionId);
			}
			return 'abgelehnt';
		})
		.immediate();
}

export function tippAblegen({
	kuerzel,
	bohneId,
	getraenk,
	jetzt,
	...eingabe
}: Rezeptwahl & {
	dosis?: number;
	verhaeltnis?: number;
	temperatur?: number;
	druckverlauf?: Druckverlauf;
	mahlgrad?: number;
	begruendung: string;
	jetzt: Date;
}): Ablageergebnis {
	const { mahlgrad, ...genannte } = claudesWerte.parse(eingabe);
	if (istZuLang(genannte.begruendung)) return { ergebnis: 'begruendung-zu-lang' };
	return datenbank()
		.transaction((): Ablageergebnis => {
			const { id } = rezeptVerlangen({ kuerzel, bohneId, getraenk }, jetzt).beste;
			const beste = rezeptversionLesen(id);
			const neue = {
				dosis: genannte.dosis ?? beste.dosis,
				verhaeltnis: genannte.verhaeltnis ?? beste.verhaeltnis,
				temperatur: genannte.temperatur ?? beste.temperatur,
				druckverlauf: genannte.druckverlauf ?? beste.druckverlauf
			};
			const verstoesse = [...grenzenPruefen(neue), ...mahlgradPruefen(mahlgrad)];
			if (verstoesse.length > 0) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse };
			const mahlgradAbstand =
				mahlgrad === undefined ? beste.mahlgradAbstand : abstandFinden(bohneId, mahlgrad);
			if (mahlgradAbstand === null) return { ergebnis: 'kein-mahlgrad' };
			if (istGleich({ ...neue, mahlgradAbstand }, beste)) return { ergebnis: 'wie-die-beste' };
			const alter = stehenderTippVonClaude(beste);
			if (alter) nieProbiertenLoeschen(alter.rezeptversionId);
			const rezeptversionId = rezeptversionEinfuegen({
				...neue,
				mahlgradAbstand,
				begruendung: genannte.begruendung,
				vorgaengerId: id,
				herkunft: 'tipp-claude',
				jetzt
			});
			return { ergebnis: 'gespeichert', rezeptversionId };
		})
		.immediate();
}

export function istNieProbierterTipp(id: number): boolean {
	return (
		datenbank()
			.prepare(
				`SELECT 1 FROM rezeptversion WHERE id = @id AND herkunft = 'tipp-claude' AND ${NIE_PROBIERT}`
			)
			.get({ id }) !== undefined
	);
}

function nieProbiertenLoeschen(id: number): void {
	datenbank().prepare(`DELETE FROM rezeptversion WHERE id = @id AND ${NIE_PROBIERT}`).run({ id });
}

function mahlgradPruefen(mahlgrad: number | undefined): Grenzverstoss[] {
	if (mahlgrad === undefined || istErlaubterWert('mahlgrad', mahlgrad)) return [];
	return [{ feld: 'mahlgrad', wert: mahlgrad, ...SHOTWERTE.mahlgrad }];
}

function abstandFinden(bohneId: number, mahlgrad: number): number | null {
	const packung = eingestelltePackung(bohneId);
	return packung && mitAbstand(mahlgrad, -packung.grundwert);
}

export function reglerfragen(jetzt: Date) {
	return befragbareLesen('zeitpunkt >= ?', jetzt, fristbeginn(jetzt).toISOString()).filter(
		({ shotId, ...wahl }) => {
			const tipp = rezept(wahl, jetzt)?.tipp;
			return tipp?.art === 'regler-fehlen' && tipp.shotId === shotId;
		}
	);
}

function angebotLesen(wahl: Rezeptwahl, jetzt: Date) {
	const { beste, tipp } = rezeptVerlangen(wahl, jetzt);
	if (tipp?.art === 'steht') return { beste, tipp: tipp.weiter };
	return { beste, tipp: tipp?.art === 'tipp' ? tipp : null };
}

function rezeptVerlangen(wahl: Rezeptwahl, jetzt: Date) {
	const gesuchtes = rezept(wahl, jetzt);
	if (!gesuchtes) {
		throw new Error(`${wahl.kuerzel} hat kein Rezept für ${wahl.getraenk} aus ${wahl.bohneId}`);
	}
	return gesuchtes;
}
