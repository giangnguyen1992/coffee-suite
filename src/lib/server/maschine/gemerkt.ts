import { z } from 'zod';
import { datenbank } from '../datenbank';
import { getraenkSchema, type Getraenk } from '../rezeptbuch';
import { schreibenErledigt } from './offeneSchreiben';

const gemerktesProfil = z.object({
	kuerzel: z.string(),
	getraenk: getraenkSchema,
	rezeptversionId: z.number().nullable()
});

const aufgespieltes = z.object({ fellowId: z.string(), rezeptversionId: z.number().nullable() });

interface Platz {
	personId: number;
	getraenk: Getraenk;
}

export function personIdLesen(kuerzel: string): number {
	const id = datenbank().prepare('SELECT id FROM person WHERE kuerzel = ?').pluck().get(kuerzel);
	if (id === undefined) throw new Error(`Die Person ${kuerzel} gibt es nicht`);
	return z.number().parse(id);
}

export function fellowIdLesen({ personId, getraenk }: Platz): string | null {
	const id = datenbank()
		.prepare('SELECT fellow_id FROM fellow_profil WHERE person_id = ? AND getraenk = ?')
		.pluck()
		.get(personId, getraenk);
	return z
		.string()
		.nullable()
		.parse(id ?? null);
}

export function gemerktesProfilLesen(fellowId: string) {
	const zeile = datenbank()
		.prepare(
			`SELECT kuerzel, getraenk, rezeptversion_id AS rezeptversionId
			FROM fellow_profil JOIN person ON person.id = person_id WHERE fellow_id = ?`
		)
		.get(fellowId);
	return zeile === undefined ? null : gemerktesProfil.parse(zeile);
}

export function aufgespieltesLesen(kuerzel: string, getraenk: Getraenk) {
	const zeile = datenbank()
		.prepare(
			`SELECT fellow_id AS fellowId, rezeptversion_id AS rezeptversionId
			FROM fellow_profil JOIN person ON person.id = person_id
			WHERE kuerzel = ? AND getraenk = ?`
		)
		.get(kuerzel, getraenk);
	return zeile === undefined ? null : aufgespieltes.parse(zeile);
}

export function antippenMerken({ personId, getraenk }: Platz, jetzt: Date): void {
	datenbank()
		.prepare('UPDATE fellow_profil SET angetippt_am = ? WHERE person_id = ? AND getraenk = ?')
		.run(jetzt.toISOString(), personId, getraenk);
}

export function fellowIdMerken({ personId, getraenk }: Platz, fellowId: string, jetzt: Date): void {
	datenbank()
		.prepare(
			`INSERT INTO fellow_profil (person_id, getraenk, fellow_id, angetippt_am) VALUES (?, ?, ?, ?)
			ON CONFLICT (person_id, getraenk) DO UPDATE SET
				fellow_id = excluded.fellow_id, rezeptversion_id = NULL, angetippt_am = excluded.angetippt_am`
		)
		.run(personId, getraenk, fellowId, jetzt.toISOString());
}

export function gemerkteIdsLesen(): string[] {
	const ids = datenbank().prepare('SELECT fellow_id FROM fellow_profil ORDER BY angetippt_am');
	return z.array(z.string()).parse(ids.pluck().all());
}

export function profilVergessen(fellowId: string): void {
	datenbank().prepare('DELETE FROM fellow_profil WHERE fellow_id = ?').run(fellowId);
	schreibenErledigt(fellowId);
}

export function rezeptversionMerken(fellowId: string, rezeptversionId: number): void {
	datenbank()
		.prepare(
			`UPDATE fellow_profil SET rezeptversion_id = (SELECT id FROM rezeptversion WHERE id = ?)
			WHERE fellow_id = ?`
		)
		.run(rezeptversionId, fellowId);
	schreibenErledigt(fellowId);
}
