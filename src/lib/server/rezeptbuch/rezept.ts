import { z } from 'zod';
import { datenbank } from '../datenbank';
import { besteWechseln } from './beste';
import { alsNaechstesTrinken } from './duell';
import { mengenhinweisLesen } from './mengenhinweis';
import {
	besteRezeptversion,
	einstellungen,
	mitFertigenZahlen,
	type Gespeicherte,
	type Rezeptwahl
} from './rezeptversion';
import { GUELTIG } from './shot';
import { artVon, startwerte } from './startwerte';
import { stehenderTippVonClaude, tippFinden, type Claudetipp } from './tippfindung';
import { juengsterVergleichbarer, mitKurve } from './verlauf';
import { getraenkSchema, roestgradSchema, startherkunftSchema } from './werte';

const rezepte = z.object({
	id: z.number(),
	herkunft: startherkunftSchema,
	startRezeptversionId: z.number().nullable()
});

const OHNE_QUELLE = { startRezeptversionId: null, mahlgradAbstand: 0 };

export function rezept(wahl: Rezeptwahl, jetzt = new Date()) {
	const stand = rezeptstandLesen(wahl, jetzt);
	if (!stand) return null;
	const { rezeptId, gespeicherte, claudetipp, vergleich, packung, alsNaechstes } = stand;
	const { herkunft, startRezeptversionId, beste } = stand;
	const mengenhinweis = packung && mengenhinweisLesen(rezeptId, packung.id, jetzt);
	return {
		herkunft,
		startRezeptversionId,
		beste,
		vergleichsShot: mitKurve(vergleich),
		packung,
		alsNaechstes,
		mengenhinweis,
		tipp:
			packung && tippFinden({ beste: gespeicherte, claudetipp, alsNaechstes, mengenhinweis, jetzt })
	};
}

export function rezeptstandLesen({ kuerzel, bohneId, getraenk }: Rezeptwahl, jetzt: Date) {
	const zeile = datenbank()
		.prepare(
			`SELECT rezept.id, herkunft, start_rezeptversion_id AS startRezeptversionId
			FROM rezept JOIN person ON person.id = person_id
			WHERE kuerzel = ? AND bohne_id = ? AND getraenk = ?`
		)
		.get(kuerzel, bohneId, getraenkSchema.parse(getraenk));
	if (!zeile) return null;
	const { id: rezeptId, herkunft, startRezeptversionId } = rezepte.parse(zeile);
	const gespeicherte = besteRezeptversion(rezeptId);
	const { packung, ...beste } = mitFertigenZahlen(gespeicherte);
	const claudetipp = stehenderTippVonClaude(gespeicherte);
	return {
		rezeptId,
		herkunft,
		startRezeptversionId,
		gespeicherte,
		beste,
		packung,
		vergleich: juengsterVergleichbarer(beste.id),
		claudetipp,
		alsNaechstes: packung && naechstesFinden(gespeicherte, claudetipp, packung.id, jetzt)
	};
}

function naechstesFinden(
	beste: Gespeicherte,
	claudetipp: Claudetipp | null,
	packungId: number,
	jetzt: Date
) {
	const naechstes = alsNaechstesTrinken(beste, packungId, jetzt);
	const wartetAufClaude =
		claudetipp !== null && naechstes?.grund === 'nochmal' && naechstes.rezeptversionId !== beste.id;
	return wartetAufClaude ? null : naechstes;
}

export function rezeptAnlegen({ kuerzel, bohneId, getraenk }: Rezeptwahl, jetzt: Date): number {
	const { druckverlauf, ...start } = startFinden({ kuerzel, bohneId, getraenk });
	const { lastInsertRowid: rezeptId } = datenbank()
		.prepare(
			`INSERT INTO rezept (person_id, bohne_id, getraenk, herkunft, start_rezeptversion_id, angelegt_am)
			SELECT id, @bohneId, @getraenk, @herkunft, @startRezeptversionId, @am
			FROM person WHERE kuerzel = @kuerzel`
		)
		.run({ kuerzel, bohneId, getraenk, ...start, am: jetzt.toISOString() });
	const { lastInsertRowid: rezeptversionId } = datenbank()
		.prepare(
			`INSERT INTO rezeptversion (rezept_id, nummer, dosis, verhaeltnis, temperatur, druckverlauf,
				mahlgrad_abstand, herkunft, begruendung, angelegt_am)
			VALUES (@rezeptId, 1, @dosis, @verhaeltnis, @temperatur, @druckverlauf,
				@mahlgradAbstand, @herkunft, @begruendung, @am)`
		)
		.run({
			rezeptId,
			...start,
			druckverlauf: JSON.stringify(druckverlauf),
			am: jetzt.toISOString()
		});
	besteWechseln(Number(rezeptversionId), 'start', jetzt);
	return Number(rezeptversionId);
}

function startFinden(wahl: Rezeptwahl) {
	return kopieFinden(wahl) ?? startvorschlagFinden(wahl) ?? tabelleLesen(wahl);
}

function kopieFinden(wahl: Rezeptwahl) {
	const zeile = datenbank()
		.prepare(
			`SELECT rezept.id AS rezeptId,
				iif(kuerzel = @kuerzel, 'eigenes-milchgetraenk', 'andere-person') AS startherkunft
			FROM rezept
			JOIN person ON person.id = person_id
			JOIN rezeptversion ON rezept_id = rezept.id
			LEFT JOIN shot ON shot.rezeptversion_id = rezeptversion.id AND ${GUELTIG}
			WHERE bohne_id = @bohneId AND iif(
				kuerzel = @kuerzel,
				getraenk <> 'espresso' AND @getraenk <> 'espresso',
				getraenk = @getraenk
			)
			ORDER BY kuerzel = @kuerzel DESC, shot.zeitpunkt DESC, shot.rowid DESC,
				rezept.angelegt_am DESC, rezept.id DESC LIMIT 1`
		)
		.get(wahl);
	if (!zeile) return null;
	const { rezeptId, startherkunft: herkunft } = z
		.object({ rezeptId: z.number(), startherkunft: startherkunftSchema })
		.parse(zeile);
	const { id, dosis, verhaeltnis, temperatur, druckverlauf, mahlgradAbstand } =
		besteRezeptversion(rezeptId);
	return {
		herkunft,
		startRezeptversionId: id,
		dosis,
		verhaeltnis,
		temperatur,
		druckverlauf,
		mahlgradAbstand,
		begruendung: null
	};
}

function startvorschlagFinden({ bohneId, getraenk }: Rezeptwahl) {
	const zeile = datenbank()
		.prepare(
			`SELECT dosis, verhaeltnis, temperatur, druckverlauf, begruendung
			FROM startvorschlag WHERE bohne_id = ? AND art = ?`
		)
		.get(bohneId, artVon(getraenk));
	if (!zeile) return null;
	return {
		...einstellungen.extend({ begruendung: z.string() }).parse(zeile),
		...OHNE_QUELLE,
		herkunft: 'startvorschlag'
	};
}

function tabelleLesen({ bohneId, getraenk }: Rezeptwahl) {
	const roestgrad = roestgradSchema.parse(
		datenbank().prepare('SELECT roestgrad FROM bohne WHERE id = ?').pluck().get(bohneId)
	);
	return {
		...startwerte(roestgrad, artVon(getraenk)),
		...OHNE_QUELLE,
		herkunft: 'tabelle',
		begruendung: null
	};
}
