import { z } from 'zod';
import { PASTELLFARBEN, type Pastellfarbe } from '#lib/pastellfarben.ts';
import { datenbank } from '../datenbank';
import { quelleSchema, type Quelle } from '../datenbank/spalten';
import { packungSpeichern, roestdatumSchema } from '../rezeptbuch';
import { angabenSchema, vergleichbar, type Angaben } from './angaben';
import { bohne } from './bohne';
import { suchen, type Gefundene } from './suchen';

export type Speicherergebnis =
	| { ergebnis: 'gespeichert'; bohneId: number; packungId?: number }
	| { ergebnis: 'gibt-es-schon'; bohnen: Gefundene[] };

export function speichern(eingabe: {
	id?: number;
	angaben: z.input<typeof angabenSchema>;
	roestdatum?: string;
	trotzdem?: boolean;
	quelle: Quelle;
	jetzt: Date;
}): Speicherergebnis {
	const { id, trotzdem = false, jetzt } = eingabe;
	const angaben = angabenSchema.parse(eingabe.angaben);
	const roestdatum = roestdatumSchema.optional().parse(eingabe.roestdatum);
	const quelle = quelleSchema.parse(eingabe.quelle);
	return datenbank()
		.transaction((): Speicherergebnis => {
			const vorher = id === undefined ? null : bohne(id);
			if (id !== undefined && !vorher) throw new Error(`Die Bohne ${id} gibt es nicht`);
			if (!trotzdem && !(vorher && istDieselbeBohne(vorher, angaben))) {
				const bohnen = doppelteFinden(angaben, id);
				if (bohnen.length > 0) return { ergebnis: 'gibt-es-schon', bohnen };
			}
			if (id !== undefined && vorher) {
				ersetzen(id, angaben, vorher.pastellfarbe);
				return { ergebnis: 'gespeichert', bohneId: id };
			}
			const bohneId = anlegen(angaben, quelle, jetzt);
			const packungId = packungSpeichern({ bohneId, roestdatum, jetzt });
			return { ergebnis: 'gespeichert', bohneId, packungId };
		})
		.immediate();
}

type Kennzeichen = Pick<Angaben, 'name' | 'roestgrad' | 'roesterei'>;

function heisstGleich(eine: Kennzeichen, andere: Kennzeichen): boolean {
	return (
		vergleichbar(eine.name) === vergleichbar(andere.name) && eine.roestgrad === andere.roestgrad
	);
}

function gleicheRoesterei(eine: Kennzeichen, andere: Kennzeichen): boolean {
	return vergleichbar(eine.roesterei ?? '') === vergleichbar(andere.roesterei ?? '');
}

export function istDieselbeBohne(vorher: Kennzeichen, nachher: Kennzeichen): boolean {
	return heisstGleich(vorher, nachher) && gleicheRoesterei(vorher, nachher);
}

function doppelteFinden(angaben: Angaben, eigeneId: number | undefined): Gefundene[] {
	const gleichnamige = suchen().filter(
		(andere) => andere.id !== eigeneId && heisstGleich(andere, angaben)
	);
	const ohneRoesterei = (andere: Gefundene) =>
		andere.roesterei === null || angaben.roesterei === null;
	return [
		...gleichnamige.filter((andere) => gleicheRoesterei(andere, angaben)),
		...gleichnamige.filter((andere) => !gleicheRoesterei(andere, angaben) && ohneRoesterei(andere))
	];
}

function ersetzen(id: number, angaben: Angaben, bisherigeFarbe: Pastellfarbe): void {
	datenbank()
		.prepare(
			`UPDATE bohne SET name = @name, roestgrad = @roestgrad, roesterei = @roesterei,
				arabica_anteil = @arabicaAnteil, entkoffeiniert = @entkoffeiniert,
				geschmackswoerter = @geschmackswoerter, shoplink = @shoplink, pastellfarbe = @pastellfarbe,
				aufbereitung = @aufbereitung, region = @region, varietaet = @varietaet,
				anbauhoehe = @anbauhoehe
			WHERE id = @id`
		)
		.run({ ...spalten(angaben, bisherigeFarbe), id });
	laenderSpeichern(id, angaben.herkunft);
}

function anlegen(angaben: Angaben, quelle: Quelle, jetzt: Date): number {
	const { lastInsertRowid } = datenbank()
		.prepare(
			`INSERT INTO bohne (name, roestgrad, roesterei, arabica_anteil, entkoffeiniert,
				geschmackswoerter, shoplink, pastellfarbe, aufbereitung, region, varietaet, anbauhoehe,
				quelle, angelegt_am)
			VALUES (@name, @roestgrad, @roesterei, @arabicaAnteil, @entkoffeiniert,
				@geschmackswoerter, @shoplink, @pastellfarbe, @aufbereitung, @region, @varietaet, @anbauhoehe,
				@quelle, @am)`
		)
		.run({ ...spalten(angaben, seltensteFarbe()), quelle, am: jetzt.toISOString() });
	const bohneId = Number(lastInsertRowid);
	laenderSpeichern(bohneId, angaben.herkunft);
	return bohneId;
}

function spalten(angaben: Angaben, farbeOhneAngabe: Pastellfarbe) {
	return {
		...angaben,
		entkoffeiniert: Number(angaben.entkoffeiniert),
		geschmackswoerter: JSON.stringify(angaben.geschmackswoerter),
		pastellfarbe: angaben.pastellfarbe ?? farbeOhneAngabe
	};
}

function laenderSpeichern(bohneId: number, herkunft: string[]): void {
	datenbank().prepare('DELETE FROM bohne_land WHERE bohne_id = ?').run(bohneId);
	const eintragen = datenbank().prepare('INSERT INTO bohne_land (bohne_id, land) VALUES (?, ?)');
	for (const land of herkunft) eintragen.run(bohneId, land);
}

function seltensteFarbe(): Pastellfarbe {
	const benutzte = datenbank().prepare('SELECT pastellfarbe FROM bohne').pluck().all();
	const anzahl = (farbe: Pastellfarbe) => benutzte.filter((benutzt) => benutzt === farbe).length;
	return PASTELLFARBEN.map(({ pastellfarbe }) => pastellfarbe).reduce((seltenste, farbe) =>
		anzahl(farbe) < anzahl(seltenste) ? farbe : seltenste
	);
}
