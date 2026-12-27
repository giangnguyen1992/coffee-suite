import { z } from 'zod';
import { grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { datenbank } from '../datenbank';
import { begruendungSchema, istZuLang } from './begruendung';
import { fristbeginn } from './fristen';
import { mitAbstand } from './grundwert';
import { shotwertePruefen } from './korrektur';
import { eingestelltePackung } from './mitruecken';
import { befragbareLesen } from './regler';
import { rezept } from './rezept';
import { rezeptversionLesen, type Gespeicherte, type Rezeptwahl } from './rezeptversion';
import {
	rezeptversionAnlegen,
	rezeptversionEinfuegen,
	type Angelegte
} from './rezeptversionAnlegen';
import { wartenderVorschlag } from './tippfindung';
import { istGleich } from './tippregel';
import { druckverlaufAngabeSchema, type Druckverlauf } from './werte';

const claudesWerte = z.strictObject({
	dosis: z.number().optional(),
	verhaeltnis: z.number().optional(),
	temperatur: z.number().optional(),
	druckverlauf: druckverlaufAngabeSchema.optional(),
	mahlgrad: z.number().optional(),
	begruendung: begruendungSchema,
	entdecker: z.strictObject({ erwarteteLaufzeit: z.number() }).optional()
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
			const { beste, tipp, entdecker } = angebotLesen(wahl, jetzt);
			if (entdecker?.kennung === kennung && entdecker.wartet === null) {
				return { ergebnis: 'angenommen', rezeptversionId: entdecker.rezeptversionId };
			}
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
	entdecker?: { erwarteteLaufzeit: number };
	jetzt: Date;
}): Ablageergebnis {
	const { mahlgrad, entdecker, ...genannte } = claudesWerte.parse(eingabe);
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
			const verstoesse = [
				...grenzenPruefen(neue),
				...shotwertePruefen({ mahlgrad }),
				...shotwertePruefen({ laufzeit: entdecker?.erwarteteLaufzeit }).map((verstoss) => ({
					...verstoss,
					feld: 'erwarteteLaufzeit'
				}))
			];
			if (verstoesse.length > 0) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse };
			const mahlgradAbstand =
				mahlgrad === undefined ? beste.mahlgradAbstand : abstandFinden(bohneId, mahlgrad);
			if (mahlgradAbstand === null) return { ergebnis: 'kein-mahlgrad' };
			if (istGleich({ ...neue, mahlgradAbstand }, beste)) return { ergebnis: 'wie-die-beste' };
			const rezeptversionId = wartendenErsetzen(beste, {
				...neue,
				mahlgradAbstand,
				begruendung: genannte.begruendung,
				erwarteteLaufzeit: entdecker?.erwarteteLaufzeit,
				vorgaengerId: id,
				herkunft: entdecker ? 'entdecker-claude' : 'tipp-claude',
				jetzt
			});
			return { ergebnis: 'gespeichert', rezeptversionId };
		})
		.immediate();
}

export function versuchAbleiten(
	{ id: vorgaengerId, rezeptId, begruendung, erwarteteLaufzeit }: Gespeicherte,
	{ dosis, mahlgradAbstand }: { dosis?: number; mahlgradAbstand: number },
	jetzt: Date
): Angelegte {
	const geaenderte = { dosis, mahlgradAbstand, begruendung, erwarteteLaufzeit };
	const abgeleiteter = { ...geaenderte, vorgaengerId, herkunft: 'entdecker', jetzt } as const;
	return {
		ergebnis: 'gespeichert',
		rezeptversionId: wartendenErsetzen({ rezeptId }, abgeleiteter)
	};
}

export function istNieProbierterTipp(id: number): boolean {
	return (
		datenbank()
			.prepare(
				`SELECT 1 FROM rezeptversion
				WHERE id = @id AND herkunft IN ('tipp-claude', 'entdecker-claude', 'entdecker')
					AND ${NIE_PROBIERT}`
			)
			.get({ id }) !== undefined
	);
}

function wartendenErsetzen(
	rezept: Pick<Gespeicherte, 'rezeptId'>,
	neuer: Parameters<typeof rezeptversionEinfuegen>[0]
): number {
	const alter = wartenderVorschlag(rezept);
	if (alter) {
		datenbank()
			.prepare(`DELETE FROM rezeptversion WHERE id = @id AND ${NIE_PROBIERT}`)
			.run({ id: alter.id });
	}
	return rezeptversionEinfuegen(neuer);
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
	const { beste, tipp, entdecker } = rezeptVerlangen(wahl, jetzt);
	if (tipp?.art === 'steht') return { beste, entdecker, tipp: tipp.weiter };
	return { beste, entdecker, tipp: tipp?.art === 'tipp' ? tipp : null };
}

function rezeptVerlangen(wahl: Rezeptwahl, jetzt: Date) {
	const gesuchtes = rezept(wahl, jetzt);
	if (!gesuchtes) {
		throw new Error(`${wahl.kuerzel} hat kein Rezept für ${wahl.getraenk} aus ${wahl.bohneId}`);
	}
	return gesuchtes;
}
