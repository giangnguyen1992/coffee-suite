import { z } from 'zod';
import { datenbank } from '../datenbank';
import { keinVersuch } from './entdecker';
import { RECHENREST, type Druckverlauf, type Herkunft } from './werte';

interface Neue {
	vorgaengerId: number;
	dosis?: number;
	verhaeltnis?: number;
	temperatur?: number;
	druckverlauf?: Druckverlauf;
	mahlgradAbstand?: number;
	herkunft: Herkunft;
	begruendung?: string | null;
	erwarteteLaufzeit?: number | null;
	jetzt: Date;
}

export interface Angelegte {
	ergebnis: 'gespeichert' | 'schon-da';
	rezeptversionId: number;
}

export function rezeptversionAnlegen(neue: Neue): Angelegte {
	const vorhandene = gleicheFinden(neue);
	if (vorhandene !== null) return { ergebnis: 'schon-da', rezeptversionId: vorhandene };
	return { ergebnis: 'gespeichert', rezeptversionId: rezeptversionEinfuegen(neue) };
}

export function rezeptversionEinfuegen(neue: Neue): number {
	const { lastInsertRowid } = datenbank()
		.prepare(
			`INSERT INTO rezeptversion (rezept_id, nummer, vorgaenger_id, dosis, verhaeltnis, temperatur,
				druckverlauf, mahlgrad_abstand, herkunft, begruendung, erwartete_laufzeit, angelegt_am)
			SELECT rezept_id,
				(SELECT max(nummer) + 1 FROM rezeptversion WHERE rezept_id = vorgaenger.rezept_id),
				id, coalesce(@dosis, dosis), coalesce(@verhaeltnis, verhaeltnis),
				coalesce(@temperatur, temperatur), coalesce(@druckverlauf, druckverlauf),
				coalesce(@mahlgradAbstand, mahlgrad_abstand), @herkunft, @begruendung,
				@erwarteteLaufzeit, @am
			FROM rezeptversion AS vorgaenger WHERE id = @vorgaengerId`
		)
		.run(alsZeile(neue));
	return Number(lastInsertRowid);
}

function alsZeile({ vorgaengerId, herkunft, druckverlauf, jetzt, ...neue }: Neue) {
	return {
		vorgaengerId,
		herkunft,
		dosis: neue.dosis ?? null,
		verhaeltnis: neue.verhaeltnis ?? null,
		temperatur: neue.temperatur ?? null,
		druckverlauf: druckverlauf ? JSON.stringify(druckverlauf) : null,
		mahlgradAbstand: neue.mahlgradAbstand ?? null,
		begruendung: neue.begruendung ?? null,
		erwarteteLaufzeit: neue.erwarteteLaufzeit ?? null,
		am: jetzt.toISOString()
	};
}

function gleicheFinden(gesuchte: Neue): number | null {
	const id = datenbank()
		.prepare(
			`SELECT gleiche.id
			FROM rezeptversion AS vorgaenger
			JOIN rezeptversion AS gleiche USING (rezept_id)
			WHERE vorgaenger.id = @vorgaengerId
				AND gleiche.dosis = coalesce(@dosis, vorgaenger.dosis)
				AND abs(gleiche.verhaeltnis - coalesce(@verhaeltnis, vorgaenger.verhaeltnis)) < ${RECHENREST}
				AND gleiche.temperatur = coalesce(@temperatur, vorgaenger.temperatur)
				AND gleiche.druckverlauf = coalesce(@druckverlauf, vorgaenger.druckverlauf)
				AND gleiche.mahlgrad_abstand = coalesce(@mahlgradAbstand, vorgaenger.mahlgrad_abstand)
				AND ${keinVersuch('gleiche.id')}
				AND (gleiche.id = vorgaenger.id OR gleiche.abgelehnt_am IS NULL)
			ORDER BY gleiche.id = @vorgaengerId DESC, gleiche.nummer DESC LIMIT 1`
		)
		.pluck()
		.get(alsZeile(gesuchte));
	return z
		.number()
		.nullable()
		.parse(id ?? null);
}
