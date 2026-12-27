import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, jsonAusText, zeitpunktAusText } from '../datenbank/spalten';
import { IST_VERSUCH } from './entdecker';
import { letzteAenderung, mitAbstand, vorlageFinden } from './grundwert';
import { ertragVon } from './mengenregel';
import { offenePackung, packungLesen } from './packung';
import { ueblicheLaufzeit } from './ueblicheLaufzeit';
import { offenerVorschlag, type Vorschlag } from './vorschlag';
import { WECHSEL_GILT } from './wechselregel';
import { wirdAngeboten } from './weggefallen';
import {
	druckverlaufSchema,
	gespeichertesGetraenkSchema,
	herkunftSchema,
	wechselgrundSchema,
	type GespeichertesGetraenk,
	type Getraenk
} from './werte';

export interface Rezeptwahl {
	kuerzel: string;
	bohneId: number;
	getraenk: Getraenk;
}

export type Lesewahl = Omit<Rezeptwahl, 'getraenk'> & { getraenk: GespeichertesGetraenk };

export function istVomSelbenRezept(eines: Lesewahl, anderes: Lesewahl): boolean {
	return (
		eines.kuerzel === anderes.kuerzel &&
		eines.bohneId === anderes.bohneId &&
		eines.getraenk === anderes.getraenk
	);
}

export const einstellungen = z.object({
	dosis: z.number(),
	verhaeltnis: z.number(),
	temperatur: z.number(),
	druckverlauf: jsonAusText(druckverlaufSchema)
});

const gespeicherte = z.array(
	einstellungen.extend({
		id: z.number(),
		rezeptId: z.number(),
		kuerzel: z.string(),
		bohneId: z.number(),
		getraenk: gespeichertesGetraenkSchema,
		nummer: z.number(),
		vorgaengerId: z.number().nullable(),
		mahlgradAbstand: z.number(),
		herkunft: herkunftSchema,
		begruendung: z.string().nullable(),
		erwarteteLaufzeit: z.number().nullable(),
		angelegtAm: zeitpunktAusText,
		istVersuch: jaNein,
		istBeste: jaNein,
		zurBesten: jsonAusText(
			z.object({ grund: wechselgrundSchema, gewechseltAm: zeitpunktAusText })
		).nullable()
	})
);

export type Gespeicherte = z.infer<typeof gespeicherte>[number];

export type Rezeptversion = ReturnType<typeof angabenVon>;

export function rezeptversion(id: number) {
	const [gelesene] = gespeicherteLesen('rezeptversion.id = ?', id);
	return gelesene ? mitFertigenZahlen(gelesene) : null;
}

export function rezeptversionen({ kuerzel, bohneId, getraenk }: Lesewahl) {
	return gespeicherteLesen(
		'kuerzel = ? AND bohne_id = ? AND getraenk = ?',
		kuerzel,
		bohneId,
		gespeichertesGetraenkSchema.parse(getraenk)
	).map(angabenVon);
}

export function angabenVon(gelesene: Gespeicherte) {
	const { packung: _, ...angaben } = mitFertigenZahlen(gelesene);
	return angaben;
}

export function juengsteOhneVorschlaege(rezeptId: number): Gespeicherte {
	const [juengste] = gespeicherteLesen(
		`rezept_id = ? AND nummer = (
			SELECT max(nummer) FROM rezeptversion
			WHERE rezept_id = rezept.id AND herkunft <> 'tipp-claude' AND NOT ${IST_VERSUCH}
		)`,
		rezeptId
	);
	if (!juengste) throw new Error(`Das Rezept ${rezeptId} hat keine Rezeptversion`);
	return juengste;
}

export function rezeptversionLesen(id: number): Gespeicherte {
	const [gelesene] = gespeicherteLesen('rezeptversion.id = ?', id);
	if (!gelesene) throw new Error(`Die Rezeptversion ${id} gibt es nicht`);
	return gelesene;
}

export function besteRezeptversion(rezeptId: number): Gespeicherte {
	const [beste] = gespeicherteLesen('rezept_id = ? AND istBeste', rezeptId);
	if (!beste) throw new Error(`Das Rezept ${rezeptId} hat keine beste Rezeptversion`);
	return beste;
}

export function besteDerBohne(bohneId: number): (Gespeicherte & Rezeptwahl)[] {
	return gespeicherteLesen('bohne_id = ? AND istBeste', bohneId).filter(wirdAngeboten);
}

export function damalsBesteRezeptversion(
	{ kuerzel, bohneId, getraenk }: Rezeptwahl,
	zeitpunkt: Date
): Gespeicherte | null {
	const [damalige] = gespeicherteLesen(
		`rezeptversion.id = (
			SELECT rezeptversion_id
			FROM beste_wechsel JOIN rezeptversion AS gewechselte ON gewechselte.id = rezeptversion_id
			WHERE gewechselte.rezept_id = rezept.id AND gewechselt_am <= ? AND ${WECHSEL_GILT}
			ORDER BY gewechselt_am DESC, beste_wechsel.id DESC LIMIT 1
		) AND kuerzel = ? AND bohne_id = ? AND getraenk = ?`,
		zeitpunkt.toISOString(),
		kuerzel,
		bohneId,
		getraenk
	);
	return damalige ?? null;
}

export function mitFertigenZahlen(gelesene: Gespeicherte) {
	const { rezeptId: _, mahlgradAbstand, ...angaben } = gelesene;
	const packung = packungLesenFuer(angaben.bohneId, mahlgradAbstand);
	return {
		...angaben,
		ertrag: ertragVon(angaben),
		mahlgrad: packung?.letzteAenderung?.auf ?? null,
		ueblicheLaufzeit: ueblicheLaufzeit(angaben.id),
		packung
	};
}

export function gespeicherteLesen(
	bedingung: string,
	...werte: (string | number | null)[]
): Gespeicherte[] {
	return gespeicherte.parse(
		datenbank()
			.prepare(
				`SELECT rezeptversion.id, rezept_id AS rezeptId, kuerzel, bohne_id AS bohneId, getraenk,
					nummer, vorgaenger_id AS vorgaengerId, dosis, verhaeltnis, temperatur, druckverlauf,
					mahlgrad_abstand AS mahlgradAbstand, rezeptversion.herkunft, begruendung,
					erwartete_laufzeit AS erwarteteLaufzeit, rezeptversion.angelegt_am AS angelegtAm,
					${IST_VERSUCH} AS istVersuch,
					rezeptversion.id = (
						SELECT rezeptversion_id
						FROM beste_wechsel JOIN rezeptversion AS gewechselte ON gewechselte.id = rezeptversion_id
						WHERE gewechselte.rezept_id = rezept.id AND ${WECHSEL_GILT}
						ORDER BY gewechselt_am DESC, beste_wechsel.id DESC LIMIT 1
					) AS istBeste,
					(
						SELECT json_object('grund', grund, 'gewechseltAm', gewechselt_am)
						FROM beste_wechsel
						WHERE rezeptversion_id = rezeptversion.id AND ${WECHSEL_GILT}
						ORDER BY gewechselt_am DESC, beste_wechsel.id DESC LIMIT 1
					) AS zurBesten
				FROM rezeptversion
				JOIN rezept ON rezept.id = rezept_id
				JOIN person ON person.id = person_id
				WHERE ${bedingung} ORDER BY nummer DESC`
			)
			.all(...werte)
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
