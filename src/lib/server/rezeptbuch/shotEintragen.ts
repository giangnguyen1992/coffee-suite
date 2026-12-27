import { z } from 'zod';
import { datenbank } from '../datenbank';
import { zeitpunktAusText } from '../datenbank/spalten';
import { auffaelligLesen } from './auffaellig';
import { bestellungLesen, zustandSetzen } from './bestellung';
import { duellAnlegen, vergleichsstand } from './duell';
import { laufzeitBeruecksichtigen, mengeBeruecksichtigen } from './duellregel';
import { einmahlungLesen } from './einmahlung';
import { OHNE_VERSUCHE } from './entdecker';
import { zuAlt } from './fristen';
import { shotAendern } from './marken';
import { ertragVon, mengeBeurteilen } from './mengenregel';
import { geoeffnetePackung } from './packung';
import { besteRezeptversion, rezeptversionLesen } from './rezeptversion';
import { GUELTIG, shotSchema } from './shot';
import { shotAuswerten } from './shotAuswerten';
import { besteDurchShot } from './shotwirkung';
import { wurdeSeitdemEntschieden } from './wechsel';
import { wirdAngeboten } from './weggefallen';

type Eingabe = z.infer<typeof shotSchema>;

export type Shotergebnis =
	| { ergebnis: 'gespeichert' | 'schon-da'; shotId: string }
	| { ergebnis: 'verworfen' };

export function shotEintragen({ jetzt, ...eingabe }: Eingabe & { jetzt: Date }): Shotergebnis {
	const neuer = shotSchema.parse(eingabe);
	if (neuer.zeitpunkt > jetzt) neuer.zeitpunkt = jetzt;
	return datenbank()
		.transaction((): Shotergebnis => {
			const getrunkene = rezeptversionLesen(neuer.rezeptversionId);
			const { rezeptId, bohneId, istBeste } = getrunkene;
			const loestEtwasAus = wirdAngeboten(getrunkene);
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
				if (neuer.verunglueckt) shotAendern({ id: vorhandener, verunglueckt: true, jetzt });
				return { ergebnis: 'schon-da', shotId: vorhandener };
			}
			if (bestellung?.zustand === 'gab-keinen') return { ergebnis: 'verworfen' };

			const juengster = juengsterGueltiger(rezeptId);
			const nurVerlauf =
				zuAlt(neuer.zeitpunkt, jetzt) || (juengster !== null && juengster > neuer.zeitpunkt);
			const trittAn =
				loestEtwasAus &&
				!nurVerlauf &&
				!istBeste &&
				!wurdeSeitdemEntschieden(rezeptId, neuer.zeitpunkt);
			const stand =
				trittAn && juengster
					? vergleichsstand(besteRezeptversion(rezeptId), neuer.packungId, neuer.zeitpunkt)
					: null;
			const einmahlungDavor = einmahlungLesen(neuer.packungId);
			zeileSpeichern(neuer, nurVerlauf);
			kurveErgaenzen(neuer.id, neuer.kurve);
			if (bestellung) zustandSetzen(bestellung.id, 'shot');
			if (stand) {
				const nachLaufzeit = laufzeitBeruecksichtigen(stand, auffaelligLesen(neuer.id));
				const menge = mengeBeurteilen(neuer.ertrag, ertragVon(getrunkene));
				duellAnlegen(neuer.id, mengeBeruecksichtigen(nachLaufzeit, menge));
			}
			if (neuer.verunglueckt) {
				alsVerunglueckt(neuer.id);
				return { ergebnis: 'gespeichert', shotId: neuer.id };
			}
			if (trittAn) {
				besteDurchShot({ id: neuer.id, am: jetzt }, getrunkene, {
					istErster: juengster === null,
					kannDuellGeben: stand?.duell != null
				});
			}
			if (loestEtwasAus) shotAuswerten(neuer.id, neuer.packungId, einmahlungDavor, jetzt);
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

function juengsterGueltiger(rezeptId: number): Date | null {
	return zeitpunktAusText.nullable().parse(
		datenbank()
			.prepare(
				`SELECT max(zeitpunkt)
				FROM shot JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
				WHERE rezept_id = ? AND ${GUELTIG} AND ${OHNE_VERSUCHE}`
			)
			.pluck()
			.get(rezeptId)
	);
}

function alsVerunglueckt(id: string): void {
	datenbank().prepare('UPDATE shot SET verunglueckt = 1 WHERE id = ?').run(id);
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
