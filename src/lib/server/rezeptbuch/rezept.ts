import { z } from 'zod';
import { datenbank } from '../datenbank';
import { letzteAenderung, mitAbstand, vorlageFinden } from './grundwert';
import { offenePackung, packungLesen } from './packung';
import { GUELTIG, vergleichsShot } from './shot';
import { artVon, startwerte } from './startwerte';
import { ueblicheLaufzeit } from './ueblicheLaufzeit';
import { offenerVorschlag, type Vorschlag } from './vorschlag';
import {
	druckverlaufSchema,
	getraenkSchema,
	herkunftSchema,
	jsonAusText,
	ohneRechenrest,
	roestgradSchema,
	zeitpunktAusText,
	type Getraenk
} from './werte';

export interface Rezeptwahl {
	kuerzel: string;
	bohneId: number;
	getraenk: Getraenk;
}

const einstellungen = z.object({
	dosis: z.number(),
	verhaeltnis: z.number(),
	temperatur: z.number(),
	druckverlauf: jsonAusText(druckverlaufSchema)
});

const rezeptversionen = einstellungen.extend({
	id: z.number(),
	nummer: z.number(),
	vorgaengerId: z.number().nullable(),
	mahlgradAbstand: z.number(),
	herkunft: herkunftSchema,
	begruendung: z.string().nullable(),
	erwarteteLaufzeit: z.number().nullable(),
	angelegtAm: zeitpunktAusText
});

const rezepte = z.object({
	id: z.number(),
	herkunft: herkunftSchema,
	startRezeptversionId: z.number().nullable()
});

const zugehoerigkeit = z.object({
	rezeptId: z.number(),
	kuerzel: z.string(),
	bohneId: z.number(),
	getraenk: getraenkSchema,
	mahlgradAbstand: z.number()
});

const OHNE_QUELLE = { startRezeptversionId: null, mahlgradAbstand: 0 };

export function rezept({ kuerzel, bohneId, getraenk }: Rezeptwahl) {
	const zeile = datenbank()
		.prepare(
			`SELECT rezept.id, herkunft, start_rezeptversion_id AS startRezeptversionId
			FROM rezept JOIN person ON person.id = person_id
			WHERE kuerzel = ? AND bohne_id = ? AND getraenk = ?`
		)
		.get(kuerzel, bohneId, getraenkSchema.parse(getraenk));
	if (!zeile) return null;
	const { id, herkunft, startRezeptversionId } = rezepte.parse(zeile);
	const { mahlgradAbstand, ...beste } = besteRezeptversion(id);
	const packung = packungLesenFuer(bohneId, mahlgradAbstand);
	return {
		herkunft,
		startRezeptversionId,
		beste: {
			...beste,
			ertrag: Math.round(ohneRechenrest(beste.dosis * beste.verhaeltnis * 10)) / 10,
			mahlgrad: packung?.letzteAenderung?.auf ?? null,
			ueblicheLaufzeit: ueblicheLaufzeit(beste.id)
		},
		vergleichsShot: vergleichsShot(beste.id),
		packung
	};
}

function besteRezeptversion(rezeptId: number) {
	return rezeptversionen.parse(
		datenbank()
			.prepare(
				`SELECT rezeptversion.id, nummer, vorgaenger_id AS vorgaengerId, dosis, verhaeltnis,
					temperatur, druckverlauf, mahlgrad_abstand AS mahlgradAbstand, herkunft, begruendung,
					erwartete_laufzeit AS erwarteteLaufzeit, angelegt_am AS angelegtAm
				FROM beste_wechsel JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
				WHERE rezept_id = ?
				ORDER BY gewechselt_am DESC, beste_wechsel.id DESC LIMIT 1`
			)
			.get(rezeptId)
	);
}

function packungLesenFuer(bohneId: number, abstand: number) {
	const id = offenePackung(bohneId);
	if (id === null) return null;
	const eingemahlen = packungLesen(id).eingemahlenAm !== null;
	const letzte = letzteAenderung(id);
	if (!letzte) {
		const ersterMahlgrad = ersterMahlgradFinden(bohneId, abstand);
		return { id, eingemahlen, vorschlag: null, ersterMahlgrad, letzteAenderung: null };
	}
	const { packungId: _, ...aenderung } = letzte;
	const mahlgrad = mitAbstand(letzte.auf, abstand);
	const offener = offenerVorschlag(id);
	return {
		id,
		eingemahlen,
		vorschlag: offener && vorschlagFertig(offener, mahlgrad),
		ersterMahlgrad: null,
		letzteAenderung: {
			...aenderung,
			von: letzte.von === null ? null : mitAbstand(letzte.von, abstand),
			auf: mahlgrad
		}
	};
}

function vorschlagFertig({ striche, ...vorschlag }: Vorschlag, mahlgrad: number) {
	return { ...vorschlag, von: mahlgrad, auf: mitAbstand(mahlgrad, striche) };
}

function ersterMahlgradFinden(fuerBohneId: number, abstand: number) {
	const vorlage = vorlageFinden(fuerBohneId);
	if (!vorlage) return null;
	const { grundwert, bohneId, gleicherRoestgrad } = vorlage;
	return { mahlgrad: mitAbstand(grundwert, abstand), bohneId, gleicherRoestgrad };
}

export function rezeptversionLesen(id: number) {
	const zeile = datenbank()
		.prepare(
			`SELECT rezept_id AS rezeptId, kuerzel, bohne_id AS bohneId, getraenk,
				mahlgrad_abstand AS mahlgradAbstand
			FROM rezeptversion
			JOIN rezept ON rezept.id = rezept_id
			JOIN person ON person.id = person_id
			WHERE rezeptversion.id = ?`
		)
		.get(id);
	if (!zeile) throw new Error(`Die Rezeptversion ${id} gibt es nicht`);
	return zugehoerigkeit.parse(zeile);
}

export function besteRezeptversionOderErste(wahl: Rezeptwahl, jetzt: Date): number {
	return rezept(wahl)?.beste.id ?? rezeptAnlegen(wahl, jetzt);
}

function rezeptAnlegen({ kuerzel, bohneId, getraenk }: Rezeptwahl, jetzt: Date): number {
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
	datenbank()
		.prepare(
			"INSERT INTO beste_wechsel (rezeptversion_id, grund, gewechselt_am) VALUES (?, 'start', ?)"
		)
		.run(rezeptversionId, jetzt.toISOString());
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
		.object({ rezeptId: z.number(), startherkunft: herkunftSchema })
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
