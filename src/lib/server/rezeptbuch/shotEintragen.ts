import { z } from 'zod';
import { datenbank } from '../datenbank';
import { bestellungLesen, zustandSetzen } from './bestellung';
import { zuAlt } from './fristen';
import { geoeffnetePackung } from './packung';
import { rezeptversionLesen } from './rezeptversion';
import { GUELTIG, shotSchema } from './shot';
import { shotAuswerten } from './shotAuswerten';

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
			geoeffnetePackung(neuer.packungId, bohneId);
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
			shotAuswerten(neuer.id, neuer.packungId, jetzt);
			return { ergebnis: 'gespeichert', shotId: neuer.id };
		})
		.immediate();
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
