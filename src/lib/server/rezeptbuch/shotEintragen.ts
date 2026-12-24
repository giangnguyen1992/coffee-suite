import { z } from 'zod';
import { datenbank } from '../datenbank';
import { bestellungLesen, zustandSetzen } from './bestellung';
import { zuAlt } from './fristen';
import { packungLesen } from './packung';
import { rezeptversionLesen } from './rezept';
import { GUELTIG, shotSchema } from './shot';

type Eingabe = z.infer<typeof shotSchema>;

export type Shotergebnis =
	| { ergebnis: 'gespeichert' | 'schon-da'; shotId: string }
	| { ergebnis: 'verworfen' };

export function shotEintragen({ jetzt, ...eingabe }: Eingabe & { jetzt: Date }): Shotergebnis {
	const neuer = shotSchema.parse(eingabe);
	if (neuer.zeitpunkt > jetzt) neuer.zeitpunkt = jetzt;
	return datenbank()
		.transaction((): Shotergebnis => {
			const { rezeptId, bohneId } = rezeptversionLesen(neuer.rezeptversionId);
			packungPruefen(neuer.packungId, bohneId);
			const bestellung =
				neuer.bestellungId === null ? null : bestellungLesen(neuer.bestellungId, jetzt);
			if (
				bestellung &&
				(bestellung.packungId !== neuer.packungId ||
					rezeptversionLesen(bestellung.rezeptversionId).rezeptId !== rezeptId)
			) {
				throw new Error(`Rezept oder Packung passen nicht zur Bestellung ${bestellung.id}`);
			}

			const vorhandener = gespeicherterShot(neuer);
			if (vorhandener !== null) {
				kurveErgaenzen(vorhandener, neuer.kurve);
				return { ergebnis: 'schon-da', shotId: vorhandener };
			}
			if (bestellung?.zustand === 'gab-keinen') return { ergebnis: 'verworfen' };

			const nurVerlauf =
				zuAlt(neuer.zeitpunkt, jetzt) || gibtSpaeterenGueltigen(rezeptId, neuer.zeitpunkt);
			zeileSpeichern(neuer, nurVerlauf);
			kurveErgaenzen(neuer.id, neuer.kurve);
			if (bestellung) zustandSetzen(bestellung.id, 'shot');
			return { ergebnis: 'gespeichert', shotId: neuer.id };
		})
		.immediate();
}

function packungPruefen(id: number, bohneId: number): void {
	const packung = packungLesen(id);
	if (packung.bohneId !== bohneId) {
		throw new Error(`Die Packung ${id} ist von einer anderen Bohne als das Rezept`);
	}
	if (packung.geoeffnetAm === null) throw new Error(`Die Packung ${id} ist noch zu`);
}

function gespeicherterShot({ id, bestellungId }: Eingabe): string | null {
	const vorhandener = datenbank()
		.prepare('SELECT id FROM shot WHERE id = ? OR bestellung_id = ? ORDER BY id = ? DESC LIMIT 1')
		.pluck()
		.get(id, bestellungId, id);
	return z
		.string()
		.nullable()
		.parse(vorhandener ?? null);
}

function gibtSpaeterenGueltigen(rezeptId: number, zeitpunkt: Date): boolean {
	return (
		datenbank()
			.prepare(
				`SELECT 1 FROM shot JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
				WHERE rezept_id = ? AND zeitpunkt > ? AND ${GUELTIG}`
			)
			.get(rezeptId, zeitpunkt.toISOString()) !== undefined
	);
}

function zeileSpeichern(neuer: Eingabe, nurVerlauf: boolean): void {
	datenbank()
		.prepare(
			`INSERT INTO shot (id, rezeptversion_id, packung_id, bestellung_id, zeitpunkt, mahlgrad, dosis,
				ertrag, laufzeit, sekunden_display, werte_von, quelle, verunglueckt, kein_shot, nur_verlauf)
			VALUES (@id, @rezeptversionId, @packungId, @bestellungId, @zeitpunkt, @mahlgrad, @dosis,
				@ertrag, @laufzeit, @sekundenDisplay, @werteVon, @quelle, 0, 0, @nurVerlauf)`
		)
		.run({
			...neuer,
			zeitpunkt: neuer.zeitpunkt.toISOString(),
			nurVerlauf: Number(nurVerlauf)
		});
}

function kurveErgaenzen(shotId: string, kurve: Eingabe['kurve']): void {
	if (!kurve) return;
	datenbank()
		.prepare('INSERT OR IGNORE INTO kurve (shot_id, punkte) VALUES (?, ?)')
		.run(shotId, JSON.stringify(kurve));
}
