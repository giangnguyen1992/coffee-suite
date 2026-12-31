import { z } from 'zod';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import { ZUSTAENDE, zustandUm, type Zustand } from './fristen';
import { naechsteVersion } from './naechsteVersion';
import { bohneVerlangen, offenePackung } from './packung';
import { personVerlangen } from './person';
import { rezeptAnlegen } from './rezept';
import { istVomSelbenRezept, rezeptversionLesen, type Rezeptwahl } from './rezeptversion';
import { wirdAngeboten } from './weggefallen';
import { gespeichertesGetraenkSchema, getraenkSchema } from './werte';

const gespeicherte = z.array(
	z.object({
		id: z.number(),
		kuerzel: z.string(),
		getraenk: gespeichertesGetraenkSchema,
		bohneId: z.number(),
		packungId: z.number(),
		rezeptversionId: z.number(),
		angetipptAm: zeitpunktAusText,
		zustand: z.enum(ZUSTAENDE)
	})
);

type Gespeicherte = z.infer<typeof gespeicherte>[number];
export type Bestellung = Gespeicherte & Rezeptwahl;

export type Bestellergebnis =
	| { ergebnis: 'bestellt' | 'besetzt'; bestellung: Bestellung }
	| { ergebnis: 'keine-offene-packung' };

export function bestellen(
	eingabe: Rezeptwahl & { rezeptversionId?: number; uebernehmen?: number; jetzt: Date }
): Bestellergebnis {
	const { kuerzel, bohneId, uebernehmen, jetzt } = eingabe;
	const wahl = { kuerzel, bohneId, getraenk: getraenkSchema.parse(eingabe.getraenk) };
	return datenbank()
		.transaction((): Bestellergebnis => {
			personVerlangen(kuerzel);
			bohneVerlangen(bohneId);
			if (uebernehmen !== undefined) bestellungLesen(uebernehmen, jetzt);
			if (eingabe.rezeptversionId !== undefined) {
				rezeptversionVerlangen(eingabe.rezeptversionId, wahl);
			}

			const aktive = offeneBestellungen(jetzt).find(({ zustand }) => zustand === 'aktiv');
			if (aktive && aktive.kuerzel !== kuerzel && aktive.id !== uebernehmen) {
				return { ergebnis: 'besetzt', bestellung: aktive };
			}
			const packungId = offenePackung(bohneId);
			if (packungId === null) return { ergebnis: 'keine-offene-packung' };

			const rezeptversionId =
				eingabe.rezeptversionId ??
				naechsteVersion(wahl, jetzt)?.rezeptversion.id ??
				rezeptAnlegen(wahl, jetzt);
			const id =
				aktive && hatSelbesRezeptUndSelbePackung(aktive, { ...wahl, packungId })
					? versionWechseln(aktive.id, rezeptversionId)
					: aktivAnlegen({ kuerzel, rezeptversionId, packungId, jetzt });
			return {
				ergebnis: 'bestellt',
				bestellung: { ...bestellungLesen(id, jetzt), getraenk: wahl.getraenk }
			};
		})
		.immediate();
}

export function bestellungBeenden({
	bestellungId,
	jetzt
}: {
	bestellungId: number;
	jetzt: Date;
}): Zustand {
	return datenbank()
		.transaction((): Zustand => {
			const { zustand } = bestellungLesen(bestellungId, jetzt);
			if (zustand !== 'aktiv' && zustand !== 'nachtragen') return zustand;
			zustandSetzen(bestellungId, 'gab-keinen');
			return 'gab-keinen';
		})
		.immediate();
}

export function bestellungLesen(id: number, jetzt: Date): Gespeicherte {
	const [bestellung] = bestellungenLesen('bestellung.id = ?', jetzt, id);
	if (!bestellung) throw new Error(`Die Bestellung ${id} gibt es nicht`);
	return bestellung;
}

export function offeneBestellungen(jetzt: Date): Bestellung[] {
	return bestellungenLesen("zustand IN ('aktiv', 'nachtragen')", jetzt)
		.filter(({ zustand }) => zustand !== 'verfallen')
		.filter(wirdAngeboten);
}

export function zustandSetzen(id: number, zustand: Zustand): void {
	datenbank().prepare('UPDATE bestellung SET zustand = ? WHERE id = ?').run(zustand, id);
}

function bestellungenLesen(bedingung: string, jetzt: Date, ...werte: number[]): Gespeicherte[] {
	const zeilen = datenbank()
		.prepare(
			`SELECT bestellung.id, kuerzel, getraenk, bohne_id AS bohneId, packung_id AS packungId,
				rezeptversion_id AS rezeptversionId, angetippt_am AS angetipptAm, zustand
			FROM bestellung
			JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
			JOIN rezept ON rezept.id = rezept_id
			JOIN person ON person.id = bestellung.person_id
			WHERE ${bedingung} ORDER BY angetippt_am, bestellung.id`
		)
		.all(...werte);
	return gespeicherte.parse(zeilen).map((bestellung) => ({
		...bestellung,
		zustand: zustandUm(jetzt, bestellung.zustand, bestellung.angetipptAm)
	}));
}

function rezeptversionVerlangen(id: number, wahl: Rezeptwahl): void {
	if (!istVomSelbenRezept(rezeptversionLesen(id), wahl)) {
		throw new Error(`Die Rezeptversion ${id} gehört zu einem anderen Rezept`);
	}
}

function hatSelbesRezeptUndSelbePackung(
	aktive: Bestellung,
	neue: Rezeptwahl & { packungId: number }
): boolean {
	return istVomSelbenRezept(aktive, neue) && aktive.packungId === neue.packungId;
}

function versionWechseln(id: number, rezeptversionId: number): number {
	datenbank()
		.prepare('UPDATE bestellung SET rezeptversion_id = ? WHERE id = ?')
		.run(rezeptversionId, id);
	return id;
}

function aktivAnlegen(neue: {
	kuerzel: string;
	rezeptversionId: number;
	packungId: number;
	jetzt: Date;
}): number {
	datenbank().prepare("UPDATE bestellung SET zustand = 'nachtragen' WHERE zustand = 'aktiv'").run();
	const { lastInsertRowid } = datenbank()
		.prepare(
			`INSERT INTO bestellung (person_id, rezeptversion_id, packung_id, angetippt_am, zustand)
			SELECT id, ?, ?, ?, 'aktiv' FROM person WHERE kuerzel = ?`
		)
		.run(neue.rezeptversionId, neue.packungId, neue.jetzt.toISOString(), neue.kuerzel);
	return Number(lastInsertRowid);
}
