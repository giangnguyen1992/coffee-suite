import { isDeepStrictEqual } from 'node:util';
import { datenbank } from '../datenbank';
import { duell } from './duell';
import { istEntschieden } from './duellregel';
import { einmahlungLesen } from './einmahlung';
import { korrekturSchema, werteBerichtigen, type Korrektur } from './korrektur';
import { offenePackung, packungLesen } from './packung';
import { rezept } from './rezept';
import { rezeptversionLesen, type Rezeptwahl } from './rezeptversion';
import { gibtShot, GUELTIG, shotVerlangen } from './shot';
import { wirkungNachholen } from './shotwirkung';
import { ueblicheLaufzeit } from './ueblicheLaufzeit';
import { offenerVorschlag } from './vorschlag';
import { wirdAngeboten } from './weggefallen';

type Stand = ReturnType<typeof standLesen>;

const OHNE_WIRKUNG = {
	beste: null,
	alsNaechstes: null,
	vergleichsShotId: null,
	ueblicheLaufzeit: null,
	duellEntschieden: false
};

export type Shotaenderung = {
	[Feld in keyof Stand]: { vorher: Stand[Feld]; nachher: Stand[Feld] } | null;
};

export function shotAendern({
	id,
	keinShot,
	verunglueckt,
	jetzt = new Date(),
	...werte
}: {
	id: string;
	keinShot?: boolean;
	verunglueckt?: boolean;
	jetzt?: Date;
} & Korrektur): Shotaenderung {
	const korrektur = korrekturSchema.parse(werte);
	return datenbank()
		.transaction((): Shotaenderung => {
			const bisheriger = shotVerlangen(id);
			const vorher = standLesen(id, jetzt);
			const einmahlungDavor = einmahlungLesen(bisheriger.packungId);
			const warGueltig = istGueltig(id);
			datenbank()
				.prepare('UPDATE shot SET kein_shot = ?, verunglueckt = ? WHERE id = ?')
				.run(
					Number(keinShot ?? bisheriger.keinShot),
					Number(verunglueckt ?? bisheriger.verunglueckt),
					id
				);
			werteBerichtigen(id, korrektur);
			if (!warGueltig && istGueltig(id) && wirdAngeboten(bisheriger)) {
				wirkungNachholen(id, einmahlungDavor, jetzt);
			}
			const nachher = standLesen(id, jetzt);
			return {
				beste: geaendert(vorher.beste, nachher.beste),
				alsNaechstes: geaendert(vorher.alsNaechstes, nachher.alsNaechstes),
				vergleichsShotId: geaendert(vorher.vergleichsShotId, nachher.vergleichsShotId),
				ueblicheLaufzeit: geaendert(vorher.ueblicheLaufzeit, nachher.ueblicheLaufzeit),
				eingemahlen: geaendert(vorher.eingemahlen, nachher.eingemahlen),
				vorschlagOffen: geaendert(vorher.vorschlagOffen, nachher.vorschlagOffen),
				duellEntschieden: geaendert(vorher.duellEntschieden, nachher.duellEntschieden)
			};
		})
		.immediate();
}

function standLesen(shotId: string, jetzt: Date) {
	const { packungId, bohneId, ...getrunkener } = shotVerlangen(shotId);
	const offene = offenePackung(bohneId);
	const imRezept = { ...getrunkener, bohneId };
	return {
		...(wirdAngeboten(imRezept) ? rezeptwirkung(shotId, imRezept, jetzt) : OHNE_WIRKUNG),
		eingemahlen: packungLesen(packungId).eingemahlenAm !== null,
		vorschlagOffen: offene !== null && offenerVorschlag(offene) !== null
	};
}

function rezeptwirkung(
	shotId: string,
	{ rezeptversionId, ...wahl }: Rezeptwahl & { rezeptversionId: number },
	jetzt: Date
) {
	const gelesenes = rezept(wahl, jetzt);
	if (!gelesenes) throw new Error(`Der Shot ${shotId} gehört zu keinem Rezept`);
	const { beste, alsNaechstes, vergleichsShot } = gelesenes;
	const folge = duell(shotId, jetzt)?.folge ?? null;
	return {
		beste: { rezeptversionId: beste.id, nummer: beste.nummer },
		alsNaechstes: alsNaechstes && {
			...alsNaechstes,
			nummer: rezeptversionLesen(alsNaechstes.rezeptversionId).nummer
		},
		vergleichsShotId: vergleichsShot?.id ?? null,
		ueblicheLaufzeit: ueblicheLaufzeit(rezeptversionId),
		duellEntschieden: istGueltig(shotId) && istEntschieden(folge)
	};
}

function istGueltig(shotId: string): boolean {
	return gibtShot(`id = ? AND ${GUELTIG}`, shotId);
}

function geaendert<Wert>(vorher: Wert, nachher: Wert): { vorher: Wert; nachher: Wert } | null {
	return isDeepStrictEqual(vorher, nachher) ? null : { vorher, nachher };
}
