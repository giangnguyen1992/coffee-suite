import { z } from 'zod';
import { datenbank } from '../datenbank';
import { bohneVerlangen, offenePackung } from './packung';
import { personVerlangen } from './person';
import { rezept, rezeptAnlegen, type Rezeptwahl } from './rezept';
import { getraenkSchema, zeitpunktAusText } from './werte';

const bestellungen = z.array(
	z.object({
		id: z.number(),
		kuerzel: z.string(),
		getraenk: getraenkSchema,
		bohneId: z.number(),
		packungId: z.number(),
		rezeptversionId: z.number(),
		angetipptAm: zeitpunktAusText,
		zustand: z.enum(['aktiv', 'nachtragen', 'shot', 'gab-keinen', 'verfallen'])
	})
);

export type Bestellung = z.infer<typeof bestellungen>[number];

export type Bestellergebnis =
	| { ergebnis: 'bestellt' | 'besetzt'; bestellung: Bestellung }
	| { ergebnis: 'keine-offene-packung' };

export function bestellen(
	eingabe: Rezeptwahl & { uebernehmen?: number; jetzt: Date }
): Bestellergebnis {
	const { kuerzel, bohneId, jetzt } = eingabe;
	const wahl = { kuerzel, bohneId, getraenk: getraenkSchema.parse(eingabe.getraenk) };
	return datenbank()
		.transaction((): Bestellergebnis => {
			personVerlangen(kuerzel);
			bohneVerlangen(bohneId);
			const packungId = offenePackung(bohneId);
			if (packungId === null) return { ergebnis: 'keine-offene-packung' };
			if (!rezept(wahl)) rezeptAnlegen(wahl, jetzt);
			datenbank()
				.prepare("UPDATE bestellung SET zustand = 'nachtragen' WHERE zustand = 'aktiv'")
				.run();
			const { lastInsertRowid } = datenbank()
				.prepare(
					`INSERT INTO bestellung (person_id, rezeptversion_id, packung_id, angetippt_am, zustand)
					SELECT id, ?, ?, ?, 'aktiv' FROM person WHERE kuerzel = ?`
				)
				.run(rezept(wahl)?.beste.id, packungId, jetzt.toISOString(), kuerzel);
			return { ergebnis: 'bestellt', bestellung: bestellungLesen(Number(lastInsertRowid)) };
		})
		.immediate();
}

export function bestellungLesen(id: number): Bestellung {
	const [bestellung] = bestellungen.parse(
		datenbank()
			.prepare(
				`SELECT bestellung.id, kuerzel, getraenk, bohne_id AS bohneId, packung_id AS packungId,
					rezeptversion_id AS rezeptversionId, angetippt_am AS angetipptAm, zustand
				FROM bestellung
				JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
				JOIN rezept ON rezept.id = rezept_id
				JOIN person ON person.id = bestellung.person_id
				WHERE bestellung.id = ?`
			)
			.all(id)
	);
	if (!bestellung) throw new Error(`Die Bestellung ${id} gibt es nicht`);
	return bestellung;
}
