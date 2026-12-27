import { z } from 'zod';
import { datenbank } from '../datenbank';
import {
	packungenVon,
	packungSpeichern,
	roestdatumBerichtigen,
	roestgradSchema
} from '../rezeptbuch';
import type { Angaben } from './angaben';
import { bohne } from './bohne';
import { istDieselbeBohne, speichern } from './speichern';
import type { Gefundene } from './suchen';

const HOECHSTENS_WIEDERHOLT = 2 * 60 * 1000;

const juengste = z.array(
	z.object({
		id: z.number(),
		name: z.string(),
		roestgrad: roestgradSchema,
		roesterei: z.string().nullable()
	})
);

type GenannteAngaben = Partial<Omit<Angaben, 'pastellfarbe'>>;

export type Bohnenansage = {
	bohneId?: number;
	angaben?: GenannteAngaben;
	neuePackung?: boolean;
	packungId?: number;
	roestdatum?: string | null;
	trotzdem?: boolean;
	jetzt: Date;
};

export type Bohnenansageergebnis =
	| { ergebnis: 'gespeichert'; bohneId: number; packungId: number | null }
	| { ergebnis: 'gibt-es-schon'; bohnen: Gefundene[]; beimBerichtigen: boolean }
	| { ergebnis: 'gerade-gespeichert'; bohneId: number; packungId: number | null }
	| {
			ergebnis:
				| 'unbekannte-bohne'
				| 'fremde-packung'
				| 'packung-ohne-bohne'
				| 'neue-und-alte-packung'
				| 'roestdatum-ohne-packung'
				| 'packung-ohne-roestdatum'
				| 'nichts-zu-aendern'
				| 'name-fehlt'
				| 'roestgrad-fehlt';
	  };

export function bohneAufAnsage(ansage: Bohnenansage): Bohnenansageergebnis {
	return datenbank()
		.transaction(() => {
			const { bohneId } = ansage;
			return bohneId === undefined ? anlegen(ansage) : ergaenzen({ ...ansage, bohneId });
		})
		.immediate();
}

function anlegen({
	angaben: { name, roestgrad, ...weitere } = {},
	packungId,
	roestdatum,
	trotzdem,
	jetzt
}: Bohnenansage): Bohnenansageergebnis {
	if (packungId !== undefined) return { ergebnis: 'packung-ohne-bohne' };
	if (name === undefined) return { ergebnis: 'name-fehlt' };
	if (roestgrad === undefined) return { ergebnis: 'roestgrad-fehlt' };
	const angaben = { ...weitere, name, roestgrad };
	const genannte = { name, roestgrad, roesterei: angaben.roesterei ?? null };
	const wiederholte = geradeAngelegte(jetzt).find((eine) => istDieselbeBohne(eine, genannte));
	if (wiederholte) {
		return { ergebnis: 'gerade-gespeichert', bohneId: wiederholte.id, packungId: null };
	}
	const neue = speichern({
		angaben,
		roestdatum: roestdatum ?? undefined,
		trotzdem,
		quelle: 'claude',
		jetzt
	});
	if (neue.ergebnis !== 'gespeichert') return { ...neue, beimBerichtigen: false };
	return { ...neue, packungId: neue.packungId ?? null };
}

function ergaenzen({
	bohneId,
	angaben = {},
	neuePackung = false,
	packungId,
	roestdatum,
	trotzdem,
	jetzt
}: Bohnenansage & { bohneId: number }): Bohnenansageergebnis {
	const bisherige = bohne(bohneId);
	if (!bisherige) return { ergebnis: 'unbekannte-bohne' };
	if (neuePackung && packungId !== undefined) return { ergebnis: 'neue-und-alte-packung' };
	if (packungId !== undefined && roestdatum === undefined) {
		return { ergebnis: 'packung-ohne-roestdatum' };
	}
	if (roestdatum !== undefined && !neuePackung && packungId === undefined) {
		return { ergebnis: 'roestdatum-ohne-packung' };
	}
	if (packungId !== undefined && !packungenVon(bohneId).some(({ id }) => id === packungId)) {
		return { ergebnis: 'fremde-packung' };
	}
	const genannte = Object.entries(angaben).filter(([, wert]) => wert !== undefined);
	if (genannte.length === 0 && !neuePackung && packungId === undefined) {
		return { ergebnis: 'nichts-zu-aendern' };
	}
	if (neuePackung) {
		const wiederholte = geradeAngelegtePackung(bohneId, roestdatum ?? null, jetzt);
		if (wiederholte !== undefined) {
			return { ergebnis: 'gerade-gespeichert', bohneId, packungId: wiederholte };
		}
	}
	if (genannte.length > 0) {
		const berichtigte = { ...bisherige, ...Object.fromEntries(genannte) };
		const { quelle } = bisherige;
		const versuch = speichern({ id: bohneId, angaben: berichtigte, trotzdem, quelle, jetzt });
		if (versuch.ergebnis !== 'gespeichert') return { ...versuch, beimBerichtigen: true };
	}
	if (neuePackung) {
		const neue = packungSpeichern({ bohneId, roestdatum: roestdatum ?? undefined, jetzt });
		return { ergebnis: 'gespeichert', bohneId, packungId: neue };
	}
	if (packungId === undefined || roestdatum === undefined) {
		return { ergebnis: 'gespeichert', bohneId, packungId: null };
	}
	roestdatumBerichtigen({ packungId, roestdatum });
	return { ergebnis: 'gespeichert', bohneId, packungId };
}

function wiederholtSeit(jetzt: Date): string {
	return new Date(jetzt.getTime() - HOECHSTENS_WIEDERHOLT).toISOString();
}

function geradeAngelegte(jetzt: Date) {
	return juengste.parse(
		datenbank()
			.prepare('SELECT id, name, roestgrad, roesterei FROM bohne WHERE angelegt_am >= ?')
			.all(wiederholtSeit(jetzt))
	);
}

function geradeAngelegtePackung(
	bohneId: number,
	roestdatum: string | null,
	jetzt: Date
): number | undefined {
	return z
		.number()
		.optional()
		.parse(
			datenbank()
				.prepare(
					'SELECT id FROM packung WHERE bohne_id = ? AND roestdatum IS ? AND angelegt_am >= ?'
				)
				.pluck()
				.get(bohneId, roestdatum, wiederholtSeit(jetzt))
		);
}
