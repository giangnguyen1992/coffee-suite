import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, quelleSchema, zeitpunktAusText, type Quelle } from '../datenbank/spalten';
import { einmahlungLesen } from './einmahlung';
import { offenenBeenden, offenerVorschlag } from './vorschlag';
import { ohneRechenrest } from './werte';

const GRUENDE = ['erster', 'neue-packung', 'einmahlen', 'vorschlag', 'zurueck'] as const;

const aenderungen = z.object({
	id: z.number(),
	packungId: z.number(),
	von: z.number().nullable(),
	auf: z.number(),
	grund: z.enum(GRUENDE),
	kuerzel: z.string().nullable(),
	quelle: quelleSchema,
	geaendertAm: zeitpunktAusText
});

const packungenMitGrundwert = z.array(
	z.object({
		packungId: z.number(),
		bohneId: z.number(),
		gleicherRoestgrad: jaNein,
		grundwert: z.number()
	})
);

export type Aenderung = z.infer<typeof aenderungen>;

export function mitAbstand(grundwert: number, abstand: number): number {
	return ohneRechenrest(grundwert + abstand);
}

export function letzteAenderung(packungId: number): Aenderung | null {
	return aenderungLesen('packung_id = ?', packungId);
}

export function grundwertAm(packungId: number, zeitpunkt: Date): number | null {
	const damalige = 'packung_id = ? AND geaendert_am <= ?';
	return aenderungLesen(damalige, packungId, zeitpunkt.toISOString())?.auf ?? null;
}

export function aenderungVerlangen(id: number): Aenderung {
	const aenderung = aenderungLesen('mahlgrad_aenderung.id = ?', id);
	if (!aenderung) throw new Error(`Die Änderung ${id} am Mahlgrad gibt es nicht`);
	return aenderung;
}

function aenderungLesen(bedingung: string, ...werte: (string | number)[]): Aenderung | null {
	const zeile = datenbank()
		.prepare(
			`SELECT mahlgrad_aenderung.id, packung_id AS packungId, von, auf, grund, kuerzel, quelle,
				geaendert_am AS geaendertAm
			FROM mahlgrad_aenderung LEFT JOIN person ON person.id = person_id
			WHERE ${bedingung} ORDER BY geaendert_am DESC, mahlgrad_aenderung.id DESC LIMIT 1`
		)
		.get(...werte);
	return zeile ? aenderungen.parse(zeile) : null;
}

interface NeuerGrundwert {
	packungId: number;
	auf: number;
	kuerzel: string | null;
	quelle: Quelle;
	grund: Aenderung['grund'];
	shotId: string | null;
	jetzt: Date;
}

export function grundwertAendern(neuer: NeuerGrundwert): void {
	const von = letzteAenderung(neuer.packungId)?.auf ?? null;
	const vorschlag = offenerVorschlag(neuer.packungId);
	const getroffen =
		vorschlag !== null && von !== null && neuer.auf === mitAbstand(von, vorschlag.striche);
	offenenBeenden(neuer.packungId, getroffen ? 'angenommen' : 'erledigt');
	aenderungSpeichern(von, neuer);
}

function aenderungSpeichern(von: number | null, { jetzt, ...neuer }: NeuerGrundwert): void {
	datenbank()
		.prepare(
			`INSERT INTO mahlgrad_aenderung (packung_id, von, auf, person_id, quelle, grund, shot_id,
				geaendert_am)
			VALUES (@packungId, @von, @auf, (SELECT id FROM person WHERE kuerzel = @kuerzel), @quelle,
				@grund, @shotId, @am)`
		)
		.run({ ...neuer, von, am: jetzt.toISOString() });
}

export function grundwertUebernehmen(bohneId: number, packungId: number, jetzt: Date): void {
	const [vorige] = zuletztGeoeffnete(bohneId);
	if (!vorige) return;
	aenderungSpeichern(vorige.grundwert, {
		packungId,
		auf: grundwertBeimEinmahlen(vorige.packungId, einmahlungLesen(vorige.packungId)?.am ?? null),
		kuerzel: null,
		quelle: 'app',
		grund: 'neue-packung',
		shotId: null,
		jetzt
	});
}

export function zuletztGeoeffnete(bohneId: number) {
	return packungenMitGrundwertLesen(
		bohneId,
		'packung.bohne_id = @bohneId ORDER BY geoeffnet_am DESC, packung.id DESC'
	);
}

export function grundwertBeimEinmahlen(packungId: number, eingemahlenAm: Date | null): number {
	return z.number().parse(
		datenbank()
			.prepare(
				`SELECT auf FROM mahlgrad_aenderung WHERE packung_id = ?
				ORDER BY geaendert_am <= ? DESC, geaendert_am DESC, id DESC LIMIT 1`
			)
			.pluck()
			.get(packungId, eingemahlenAm?.toISOString() ?? null)
	);
}

export function vorlageFinden(bohneId: number) {
	const [juengste] = packungenMitGrundwertLesen(
		bohneId,
		'eingemahlen_am IS NOT NULL ORDER BY packung.id DESC'
	)
		.flatMap((packung) => {
			const einmahlung = einmahlungLesen(packung.packungId);
			return einmahlung ? [{ ...packung, am: einmahlung.am.getTime() }] : [];
		})
		.sort(
			(eine, andere) =>
				Number(andere.gleicherRoestgrad) - Number(eine.gleicherRoestgrad) || andere.am - eine.am
		);
	return juengste ?? null;
}

function packungenMitGrundwertLesen(bohneId: number, auswahl: string) {
	const zeilen = datenbank()
		.prepare(
			`SELECT packung.id AS packungId, andere.id AS bohneId,
				andere.roestgrad = eigene.roestgrad AS gleicherRoestgrad,
				(SELECT auf FROM mahlgrad_aenderung WHERE packung_id = packung.id
					ORDER BY geaendert_am DESC, id DESC LIMIT 1) AS grundwert
			FROM packung
			JOIN bohne AS andere ON andere.id = packung.bohne_id
			JOIN bohne AS eigene ON eigene.id = @bohneId
			WHERE grundwert IS NOT NULL AND ${auswahl}`
		)
		.all({ bohneId });
	return packungenMitGrundwert.parse(zeilen);
}
