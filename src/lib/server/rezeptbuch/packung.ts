import { z } from 'zod';
import { datenbank } from '../datenbank';
import { roestdatumSchema } from './werte';

const packungen = z.object({
	bohneId: z.number(),
	geoeffnetAm: z.string().nullable(),
	leerAm: z.string().nullable()
});

export function packungLesen(id: number) {
	const zeile = datenbank()
		.prepare(
			'SELECT bohne_id AS bohneId, geoeffnet_am AS geoeffnetAm, leer_am AS leerAm FROM packung WHERE id = ?'
		)
		.get(id);
	if (!zeile) throw new Error(`Die Packung ${id} gibt es nicht`);
	return packungen.parse(zeile);
}

export function offenePackung(bohneId: number): number | null {
	const id = datenbank()
		.prepare(
			'SELECT id FROM packung WHERE bohne_id = ? AND geoeffnet_am IS NOT NULL AND leer_am IS NULL'
		)
		.pluck()
		.get(bohneId);
	return z
		.number()
		.nullable()
		.parse(id ?? null);
}

export function bohneVerlangen(id: number): void {
	if (!datenbank().prepare('SELECT 1 FROM bohne WHERE id = ?').get(id)) {
		throw new Error(`Die Bohne ${id} gibt es nicht`);
	}
}

export function packungSpeichern(eingabe: {
	bohneId: number;
	roestdatum?: string;
	jetzt: Date;
}): number {
	const { bohneId, jetzt } = eingabe;
	const roestdatum = roestdatumSchema.optional().parse(eingabe.roestdatum);
	return datenbank()
		.transaction(() => {
			bohneVerlangen(bohneId);
			const { lastInsertRowid } = datenbank()
				.prepare('INSERT INTO packung (bohne_id, roestdatum, angelegt_am) VALUES (?, ?, ?)')
				.run(bohneId, roestdatum ?? null, jetzt.toISOString());
			return Number(lastInsertRowid);
		})
		.immediate();
}

export function packungOeffnen({
	packungId,
	jetzt
}: {
	packungId: number;
	jetzt: Date;
}): 'geoeffnet' | 'andere-offen' {
	return datenbank()
		.transaction(() => {
			const { bohneId, leerAm } = packungLesen(packungId);
			if (leerAm !== null) throw new Error(`Die Packung ${packungId} ist schon leer`);
			const offene = offenePackung(bohneId);
			if (offene === packungId) return 'geoeffnet';
			if (offene !== null) return 'andere-offen';
			datenbank()
				.prepare('UPDATE packung SET geoeffnet_am = ? WHERE id = ?')
				.run(jetzt.toISOString(), packungId);
			return 'geoeffnet';
		})
		.immediate();
}
