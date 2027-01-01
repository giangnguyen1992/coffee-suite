import { z } from 'zod';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import type { VorbereitetesBild } from './bildVorbereiten';
import { bohne } from './bohne';

const MEDIENTYP = 'image/webp';

const gespeichertes = z.object({
	bild: z.instanceof(Uint8Array<ArrayBuffer>),
	medientyp: z.literal(MEDIENTYP),
	geaendertAm: zeitpunktAusText
});

export function bild(bohneId: number) {
	const zeile = datenbank()
		.prepare(
			'SELECT bild, medientyp, geaendert_am AS geaendertAm FROM bohne_bild WHERE bohne_id = ?'
		)
		.get(bohneId);
	return zeile ? gespeichertes.parse(zeile) : null;
}

export function bildSpeichern({
	bohneId,
	bild: { bytes },
	jetzt
}: {
	bohneId: number;
	bild: VorbereitetesBild;
	jetzt: Date;
}): 'gespeichert' | 'gibt-es-nicht' {
	return datenbank()
		.transaction(() => {
			if (!bohne(bohneId)) return 'gibt-es-nicht';
			const ersetztes = bild(bohneId)?.geaendertAm.getTime() ?? -Infinity;
			const geaendertAm = new Date(Math.max(jetzt.getTime(), ersetztes + 1));
			datenbank()
				.prepare(
					`INSERT INTO bohne_bild (bohne_id, bild, medientyp, geaendert_am) VALUES (?, ?, ?, ?)
					ON CONFLICT (bohne_id) DO UPDATE SET
						bild = excluded.bild, medientyp = excluded.medientyp, geaendert_am = excluded.geaendert_am`
				)
				.run(bohneId, bytes, MEDIENTYP, geaendertAm.toISOString());
			return 'gespeichert';
		})
		.immediate();
}

export function bildAufAnsage({
	bildVom,
	...neues
}: Parameters<typeof bildSpeichern>[0] & { bildVom: Date | null }):
	| ReturnType<typeof bildSpeichern>
	| 'inzwischen-anders' {
	return datenbank()
		.transaction(() => {
			const jetziges = bild(neues.bohneId)?.geaendertAm.getTime();
			return jetziges === bildVom?.getTime() ? bildSpeichern(neues) : 'inzwischen-anders';
		})
		.immediate();
}
