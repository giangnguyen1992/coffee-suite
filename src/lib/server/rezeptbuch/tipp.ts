import { z } from 'zod';
import { grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { datenbank } from '../datenbank';
import { fristbeginn } from './fristen';
import { befragbareLesen } from './regler';
import { rezept } from './rezept';
import { rezeptversionLesen, type Rezeptwahl } from './rezeptversion';
import { rezeptversionAnlegen, rezeptversionEinfuegen } from './rezeptversionAnlegen';
import { istGleich } from './tippregel';
import { druckverlaufSchema, type Druckverlauf } from './werte';

const claudesWerte = z.strictObject({
	dosis: z.number().optional(),
	verhaeltnis: z.number().optional(),
	temperatur: z.number().optional(),
	druckverlauf: druckverlaufSchema.optional(),
	begruendung: z.string().trim().min(1)
});

type Antwort = Rezeptwahl & { kennung: string; jetzt: Date };

export type Annahmeergebnis =
	| { ergebnis: 'angenommen'; rezeptversionId: number }
	| { ergebnis: 'ueberholt' };

export type Ablageergebnis =
	| { ergebnis: 'gespeichert'; rezeptversionId: number }
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] }
	| { ergebnis: 'wie-die-beste' };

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
	begruendung: string;
	jetzt: Date;
}): Ablageergebnis {
	const genannte = claudesWerte.parse(eingabe);
	return datenbank()
		.transaction((): Ablageergebnis => {
			const { id } = rezeptVerlangen({ kuerzel, bohneId, getraenk }, jetzt).beste;
			const beste = rezeptversionLesen(id);
			const neue = {
				...beste,
				dosis: genannte.dosis ?? beste.dosis,
				verhaeltnis: genannte.verhaeltnis ?? beste.verhaeltnis,
				temperatur: genannte.temperatur ?? beste.temperatur,
				druckverlauf: genannte.druckverlauf ?? beste.druckverlauf
			};
			if (istGleich(neue, beste)) return { ergebnis: 'wie-die-beste' };
			const verstoesse = grenzenPruefen(neue);
			if (verstoesse.length > 0) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse };
			const rezeptversionId = rezeptversionEinfuegen({
				...genannte,
				vorgaengerId: id,
				herkunft: 'tipp-claude',
				jetzt
			});
			return { ergebnis: 'gespeichert', rezeptversionId };
		})
		.immediate();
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
