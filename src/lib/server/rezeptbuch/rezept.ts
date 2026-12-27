import { z } from 'zod';
import { datenbank } from '../datenbank';
import { besteWechseln } from './beste';
import { alsNaechstesTrinken, warumNochNichtProbieren } from './duell';
import { OHNE_VERSUCHE } from './entdecker';
import { mengenhinweisLesen } from './mengenhinweis';
import {
	besteRezeptversion,
	einstellungen,
	mitFertigenZahlen,
	type Lesewahl,
	type Rezeptwahl
} from './rezeptversion';
import { GUELTIG } from './shot';
import { artVon, startwerte } from './startwerte';
import { claudetippAus, entdeckerAus, tippFinden, wartenderVorschlag } from './tippfindung';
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
	const { rezeptId, gespeicherte, vergleich, packung, alsNaechstes } = stand;
	const { herkunft, startRezeptversionId, beste } = stand;
	const wartender = wartenderVorschlag(gespeicherte);
	const claudetipp = claudetippAus(wartender, gespeicherte);
	const wartet = packung && warumNochNichtProbieren(gespeicherte, packung.id, jetzt);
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
			packung &&
			tippFinden({ beste: gespeicherte, claudetipp, alsNaechstes, mengenhinweis, jetzt }),
		entdecker: packung && entdeckerAus(wartender, gespeicherte, wartet),
		versuchWartetAuf: packung ? wartet : 'keine-offene-packung'
	};
}

export function startherkunft({ kuerzel, bohneId, getraenk }: Lesewahl) {
	const zeile = datenbank()
		.prepare(
			`SELECT rezept.id, herkunft, start_rezeptversion_id AS startRezeptversionId
			FROM rezept JOIN person ON person.id = person_id
			WHERE kuerzel = ? AND bohne_id = ? AND getraenk = ?`
		)
		.get(kuerzel, bohneId, getraenk);
	return zeile ? rezepte.parse(zeile) : null;
}

export function rezeptstandLesen({ kuerzel, bohneId, getraenk }: Rezeptwahl, jetzt: Date) {
	const gelesene = startherkunft({ kuerzel, bohneId, getraenk: getraenkSchema.parse(getraenk) });
	if (!gelesene) return null;
	const { id: rezeptId, herkunft, startRezeptversionId } = gelesene;
	const gespeicherte = besteRezeptversion(rezeptId);
	const { packung, ...beste } = mitFertigenZahlen(gespeicherte);
	return {
		rezeptId,
		herkunft,
		startRezeptversionId,
		gespeicherte,
		beste,
		packung,
		vergleich: juengsterVergleichbarer(beste.id),
		alsNaechstes: packung && alsNaechstesTrinken(gespeicherte, packung.id, jetzt)
	};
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
	const rezeptId = datenbank()
		.prepare(
			`SELECT rezept.id
			FROM rezept
			JOIN person ON person.id = person_id
			JOIN rezeptversion ON rezept_id = rezept.id
			LEFT JOIN shot ON shot.rezeptversion_id = rezeptversion.id AND ${GUELTIG}
				AND ${OHNE_VERSUCHE}
			WHERE bohne_id = @bohneId AND kuerzel <> @kuerzel AND getraenk = @getraenk
			ORDER BY shot.zeitpunkt DESC, shot.rowid DESC, rezept.angelegt_am DESC, rezept.id DESC
			LIMIT 1`
		)
		.pluck()
		.get(wahl);
	if (rezeptId === undefined) return null;
	const { id, dosis, verhaeltnis, temperatur, druckverlauf, mahlgradAbstand } = besteRezeptversion(
		z.number().parse(rezeptId)
	);
	return {
		herkunft: 'andere-person',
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
