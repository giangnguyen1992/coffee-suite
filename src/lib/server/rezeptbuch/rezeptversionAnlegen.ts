import { z } from 'zod';
import { datenbank } from '../datenbank';
import type { Herkunft } from './werte';

interface Neue {
	vorgaengerId: number;
	dosis: number;
	mahlgradAbstand: number;
	herkunft: Herkunft;
	jetzt: Date;
}

export interface Angelegte {
	ergebnis: 'gespeichert' | 'schon-da';
	rezeptversionId: number;
}

export function rezeptversionAnlegen({ jetzt, ...neue }: Neue): Angelegte {
	const vorhandene = gleicheFinden(neue);
	if (vorhandene !== null) return { ergebnis: 'schon-da', rezeptversionId: vorhandene };
	const { lastInsertRowid } = datenbank()
		.prepare(
			`INSERT INTO rezeptversion (rezept_id, nummer, vorgaenger_id, dosis, verhaeltnis, temperatur,
				druckverlauf, mahlgrad_abstand, herkunft, angelegt_am)
			SELECT rezept_id,
				(SELECT max(nummer) + 1 FROM rezeptversion WHERE rezept_id = vorgaenger.rezept_id),
				id, @dosis, verhaeltnis, temperatur, druckverlauf, @mahlgradAbstand, @herkunft, @am
			FROM rezeptversion AS vorgaenger WHERE id = @vorgaengerId`
		)
		.run({ ...neue, am: jetzt.toISOString() });
	return { ergebnis: 'gespeichert', rezeptversionId: Number(lastInsertRowid) };
}

function gleicheFinden(gesucht: Omit<Neue, 'jetzt'>): number | null {
	const id = datenbank()
		.prepare(
			`SELECT gleiche.id
			FROM rezeptversion AS vorgaenger
			JOIN rezeptversion AS gleiche USING (rezept_id, verhaeltnis, temperatur, druckverlauf)
			WHERE vorgaenger.id = @vorgaengerId
				AND gleiche.dosis = @dosis AND gleiche.mahlgrad_abstand = @mahlgradAbstand
			ORDER BY gleiche.id = @vorgaengerId DESC, gleiche.nummer DESC LIMIT 1`
		)
		.pluck()
		.get(gesucht);
	return z
		.number()
		.nullable()
		.parse(id ?? null);
}
