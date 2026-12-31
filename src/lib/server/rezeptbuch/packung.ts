import { z } from 'zod';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import { einmahlungLesen } from './einmahlung';
import { grundwertUebernehmen } from './grundwert';
import { roestdatumSchema } from './werte';

const packungen = z.object({
	bohneId: z.number(),
	roestdatum: z.string().nullable(),
	geoeffnetAm: z.string().nullable(),
	leerAm: z.string().nullable()
});

const packungenDerBohne = z.array(
	z.object({
		id: z.number(),
		roestdatum: roestdatumSchema.nullable(),
		geoeffnetAm: zeitpunktAusText.nullable(),
		leerAm: zeitpunktAusText.nullable()
	})
);

const offenePackungenSchema = z.array(z.object({ id: z.number(), bohneId: z.number() }));

export function packungLesen(id: number) {
	const zeile = datenbank()
		.prepare(
			`SELECT bohne_id AS bohneId, roestdatum, geoeffnet_am AS geoeffnetAm, leer_am AS leerAm
			FROM packung WHERE id = ?`
		)
		.get(id);
	if (!zeile) throw new Error(`Die Packung ${id} gibt es nicht`);
	return { ...packungen.parse(zeile), eingemahlenAm: einmahlungLesen(id)?.am ?? null };
}

export function packungenVon(bohneId: number) {
	const zeilen = datenbank()
		.prepare(
			`SELECT id, roestdatum, geoeffnet_am AS geoeffnetAm, leer_am AS leerAm
			FROM packung WHERE bohne_id = ? ORDER BY id DESC`
		)
		.all(bohneId);
	return packungenDerBohne
		.parse(zeilen)
		.map((packung) => ({ ...packung, eingemahlen: einmahlungLesen(packung.id) !== null }));
}

export function geoeffnetePackung(id: number, bohneId: number) {
	const packung = packungLesen(id);
	if (packung.bohneId !== bohneId) {
		throw new Error(`Die Packung ${id} ist von einer anderen Bohne als das Rezept`);
	}
	if (packung.geoeffnetAm === null) throw new Error(`Die Packung ${id} ist noch zu`);
	return packung;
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

export function damalsOffenePackung(bohneId: number, von: Date, bis: Date): number | null {
	const id = datenbank()
		.prepare(
			`SELECT id FROM packung
			WHERE bohne_id = ? AND geoeffnet_am <= ? AND (leer_am IS NULL OR leer_am > ?)
			ORDER BY geoeffnet_am DESC, id DESC LIMIT 1`
		)
		.pluck()
		.get(bohneId, bis.toISOString(), von.toISOString());
	return z
		.number()
		.nullable()
		.parse(id ?? null);
}

function offenePackungen() {
	return offenePackungenSchema.parse(
		datenbank()
			.prepare(
				`SELECT id, bohne_id AS bohneId FROM packung
				WHERE geoeffnet_am IS NOT NULL AND leer_am IS NULL`
			)
			.all()
	);
}

function gibtEs(packungId: number): boolean {
	return datenbank().prepare('SELECT 1 FROM packung WHERE id = ?').get(packungId) !== undefined;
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

export function roestdatumBerichtigen(eingabe: {
	packungId: number;
	roestdatum: string | null;
}): void {
	const { packungId } = eingabe;
	const roestdatum = roestdatumSchema.nullable().parse(eingabe.roestdatum);
	const { changes } = datenbank()
		.prepare('UPDATE packung SET roestdatum = ? WHERE id = ?')
		.run(roestdatum, packungId);
	if (changes === 0) throw new Error(`Die Packung ${packungId} gibt es nicht`);
}

export function packungOeffnen({
	packungId,
	andere,
	jetzt
}: {
	packungId: number;
	andere?: { packungId: number; istLeer: boolean }[];
	jetzt: Date;
}): 'geoeffnet' | 'andere-offen' | 'ueberholt' {
	const leere = (andere ?? []).filter(({ istLeer }) => istLeer).map((eine) => eine.packungId);
	if (leere.includes(packungId)) {
		throw new Error(`Die Packung ${packungId} kann nicht zugleich leer und offen sein`);
	}
	return datenbank()
		.transaction(() => {
			const { bohneId, geoeffnetAm, leerAm } = packungLesen(packungId);
			if (leerAm !== null) return 'ueberholt';
			const istZu = geoeffnetAm === null;
			if (istZu) {
				const offene = offenePackungen();
				const vonDerselbenBohne = offene.find((eine) => eine.bohneId === bohneId);
				if (vonDerselbenBohne && !leere.includes(vonDerselbenBohne.id)) return 'andere-offen';
				const genannte = andere?.map((eine) => eine.packungId);
				if (genannte && !offene.every(({ id }) => genannte.includes(id))) return 'andere-offen';
			}
			for (const id of leere) if (gibtEs(id)) packungLeer({ packungId: id, jetzt });
			if (!istZu) return 'geoeffnet';
			datenbank()
				.prepare('UPDATE packung SET geoeffnet_am = ? WHERE id = ?')
				.run(jetzt.toISOString(), packungId);
			grundwertUebernehmen(bohneId, packungId, jetzt);
			return 'geoeffnet';
		})
		.immediate();
}

export function packungLeer({ packungId, jetzt }: { packungId: number; jetzt: Date }): void {
	datenbank()
		.transaction(() => {
			const { geoeffnetAm, leerAm } = packungLesen(packungId);
			if (geoeffnetAm === null) throw new Error(`Die Packung ${packungId} ist noch zu`);
			if (leerAm !== null) return;
			datenbank()
				.prepare('UPDATE packung SET leer_am = ? WHERE id = ?')
				.run(jetzt.toISOString(), packungId);
		})
		.immediate();
}

export function einmahlen(eingemahlen: {
	packungId: number;
	grund: 'shot' | 'passt-so';
	shotId: string | null;
	jetzt: Date;
}): void {
	datenbank()
		.prepare(
			`UPDATE packung SET eingemahlen_am = @am, eingemahlen_grund = @grund,
				eingemahlen_shot_id = @shotId
			WHERE id = @packungId`
		)
		.run({ ...eingemahlen, am: eingemahlen.jetzt.toISOString() });
}
