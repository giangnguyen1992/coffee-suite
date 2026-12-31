import { z } from 'zod';
import { grenzenPruefen, type Grenzverstoss } from '#lib/maschinengrenzen.ts';
import { datenbank } from '../datenbank';
import { jsonAusText } from '../datenbank/spalten';
import {
	artVon,
	druckverlaufSchema,
	gespeichertesGetraenkSchema,
	istZuLang,
	startwerte,
	type Art,
	type Druckverlauf
} from '../rezeptbuch';
import { bohne } from './bohne';

const ARTEN = ['milch', 'espresso'] as const satisfies Art[];

const gespeicherte = z.array(
	z.object({
		art: z.enum(ARTEN),
		dosis: z.number(),
		verhaeltnis: z.number(),
		temperatur: z.number(),
		druckverlauf: jsonAusText(druckverlaufSchema),
		begruendung: z.string()
	})
);

type Vorgeschlagenes = {
	dosis?: number;
	verhaeltnis?: number;
	temperatur?: number;
	druckverlauf?: Druckverlauf;
	begruendung: string;
};

export type Startvorschlagergebnis =
	| { ergebnis: 'gespeichert' }
	| { ergebnis: 'ausserhalb-der-grenzen'; verstoesse: Grenzverstoss[] }
	| { ergebnis: 'hat-schon-rezept'; art: Art }
	| { ergebnis: 'unbekannte-bohne' | 'begruendung-zu-lang' };

export function startvorschlaegeVon(bohneId: number) {
	return gespeicherte.parse(
		datenbank()
			.prepare(
				`SELECT art, dosis, verhaeltnis, temperatur, druckverlauf, begruendung
				FROM startvorschlag WHERE bohne_id = ? ORDER BY art DESC`
			)
			.all(bohneId)
	);
}

export function startvorschlagSpeichern({
	bohneId,
	jetzt,
	...genannte
}: { bohneId: number; jetzt: Date } & Partial<
	Record<Art, Vorgeschlagenes>
>): Startvorschlagergebnis {
	return datenbank()
		.transaction((): Startvorschlagergebnis => {
			const roestgrad = bohne(bohneId)?.roestgrad;
			if (!roestgrad) return { ergebnis: 'unbekannte-bohne' };
			const vorschlaege = ARTEN.flatMap((art) => {
				const genannter = genannte[art];
				if (!genannter) return [];
				const start = startwerte(roestgrad, art);
				return {
					art,
					dosis: genannter.dosis ?? start.dosis,
					verhaeltnis: genannter.verhaeltnis ?? start.verhaeltnis,
					temperatur: genannter.temperatur ?? start.temperatur,
					druckverlauf: genannter.druckverlauf ?? start.druckverlauf,
					begruendung: genannter.begruendung.trim()
				};
			});
			if (vorschlaege.some(({ begruendung }) => istZuLang(begruendung))) {
				return { ergebnis: 'begruendung-zu-lang' };
			}
			const verstoesse = vorschlaege.flatMap(({ art, ...werte }) =>
				grenzenPruefen(werte).map((eine) => ({ ...eine, feld: `${art}.${eine.feld}` }))
			);
			if (verstoesse.length > 0) return { ergebnis: 'ausserhalb-der-grenzen', verstoesse };
			const vergebener = vorschlaege.find(({ art }) => vergebeneArten(bohneId).includes(art));
			if (vergebener) return { ergebnis: 'hat-schon-rezept', art: vergebener.art };
			for (const vorschlag of vorschlaege) ersetzen(bohneId, vorschlag, jetzt);
			return { ergebnis: 'gespeichert' };
		})
		.immediate();
}

function vergebeneArten(bohneId: number): Art[] {
	const getraenke = datenbank()
		.prepare('SELECT getraenk FROM rezept WHERE bohne_id = ?')
		.pluck()
		.all(bohneId);
	return z.array(gespeichertesGetraenkSchema).parse(getraenke).map(artVon);
}

function ersetzen(
	bohneId: number,
	{ druckverlauf, ...vorschlag }: Required<Vorgeschlagenes> & { art: Art },
	jetzt: Date
): void {
	datenbank()
		.prepare(
			`INSERT INTO startvorschlag (bohne_id, art, dosis, verhaeltnis, temperatur, druckverlauf,
				begruendung, angelegt_am)
			VALUES (@bohneId, @art, @dosis, @verhaeltnis, @temperatur, @druckverlauf, @begruendung, @am)
			ON CONFLICT DO UPDATE SET dosis = excluded.dosis, verhaeltnis = excluded.verhaeltnis,
				temperatur = excluded.temperatur, druckverlauf = excluded.druckverlauf,
				begruendung = excluded.begruendung, angelegt_am = excluded.angelegt_am`
		)
		.run({
			...vorschlag,
			bohneId,
			druckverlauf: JSON.stringify(druckverlauf),
			am: jetzt.toISOString()
		});
}
