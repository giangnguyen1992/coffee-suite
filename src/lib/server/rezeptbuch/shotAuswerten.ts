import { z } from 'zod';
import { datenbank } from '../datenbank';
import { einmahlungLesen, type Einmahlung } from './einmahlung';
import { grundwertBeimEinmahlen, letzteAenderung, mitAbstand, type Aenderung } from './grundwert';
import { einmahlen, packungLesen } from './packung';
import { GUELTIG } from './shot';
import { HAT_GEPASST, ueblicheLaufzeit, ueblicheLaufzeitSetzen } from './ueblicheLaufzeit';
import { offenenBeenden, vorschlagen } from './vorschlag';
import { jaNein, zeitpunktAusText } from './werte';
import { zeitBeurteilen, type Urteil } from './zeitregel';

const messbare = z.array(
	z.object({
		id: z.string(),
		rezeptversionId: z.number(),
		zeitpunkt: zeitpunktAusText,
		mahlgrad: z.number(),
		mahlgradAbstand: z.number(),
		ertrag: z.number(),
		laufzeit: z.number(),
		hatGepasst: jaNein
	})
);

type Vergleichbarer = z.infer<typeof messbare>[number];

export function shotAuswerten(
	shotId: string,
	packungId: number,
	einmahlungDavor: Einmahlung | null,
	jetzt: Date
): void {
	const { leerAm } = packungLesen(packungId);
	const letzte = letzteAenderung(packungId);
	if (leerAm !== null || !letzte) return;
	const [shot, ...davor] = vergleichbareLesen(packungId, letzte.auf);
	if (shot?.id !== shotId) return;

	const urteil = zeitBeurteilen({
		shot,
		uebliche: ueblicheLaufzeit(shot.rezeptversionId),
		eingemahlen: einmahlungDavor !== null
	});
	if (urteil.zeit === 'ohne-urteil') {
		ueblicheLaufzeitSetzen(shotId, 'erster', jetzt);
		return;
	}
	offenenBeenden(packungId, 'erledigt');

	const urteile = urteileDavor(davor, packungId, einmahlungDavor, letzte.auf);
	const frischVerstellt = istFrischVerstellt(einmahlungDavor, letzte, urteile);
	if (urteil.zeit === 'passt') {
		if (einmahlungDavor === null) {
			einmahlen({ packungId, grund: 'shot', shotId, jetzt });
			ueblicheLaufzeitSetzen(shotId, 'einmahlen', jetzt);
		} else if (frischVerstellt) {
			ueblicheLaufzeitSetzen(shotId, 'verstellen', jetzt);
		}
		return;
	}
	const { zeit: begruendung, striche } = urteil;
	const voriges = urteile.find(({ zeit }) => zeit !== 'ohne-urteil');
	if (einmahlungDavor === null || frischVerstellt || voriges?.zeit === begruendung) {
		vorschlagen({ packungId, shotId, striche, begruendung, jetzt });
	}
}

export function istMitgerueckt(packungId: number): boolean {
	const letzte = letzteAenderung(packungId);
	if (!letzte) return false;
	const einmahlung = einmahlungLesen(packungId);
	const davor = vergleichbareLesen(packungId, letzte.auf);
	const urteile = urteileDavor(davor, packungId, einmahlung, letzte.auf);
	return istFrischVerstellt(einmahlung, letzte, urteile);
}

function istFrischVerstellt(
	einmahlung: Einmahlung | null,
	letzte: Aenderung,
	urteile: Urteil[]
): boolean {
	return (
		einmahlung !== null &&
		letzte.geaendertAm > einmahlung.am &&
		!urteile.some(({ zeit }) => zeit === 'passt')
	);
}

function urteileDavor(
	davor: Vergleichbarer[],
	packungId: number,
	einmahlung: Einmahlung | null,
	grundwert: number
): Urteil[] {
	const ohneShotBestaetigt =
		einmahlung !== null &&
		einmahlung.shotId === null &&
		grundwertBeimEinmahlen(packungId, einmahlung.am) === grundwert;
	if (!ohneShotBestaetigt) return davor.map(damaligesUrteil);
	const seitdem = davor.filter(({ zeitpunkt }) => zeitpunkt > einmahlung.am);
	return [...seitdem.map(damaligesUrteil), { zeit: 'passt' }];
}

function damaligesUrteil(shot: Vergleichbarer): Urteil {
	if (shot.hatGepasst) return { zeit: 'passt' };
	return zeitBeurteilen({
		shot,
		uebliche: ueblicheLaufzeit(shot.rezeptversionId, shot.id),
		eingemahlen: true
	});
}

function vergleichbareLesen(packungId: number, grundwert: number): Vergleichbarer[] {
	const zeilen = datenbank()
		.prepare(
			`SELECT shot.id, rezeptversion_id AS rezeptversionId, zeitpunkt, mahlgrad,
				mahlgrad_abstand AS mahlgradAbstand, ertrag, laufzeit,
				${HAT_GEPASST} AS hatGepasst
			FROM shot JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
			WHERE packung_id = ? AND ertrag IS NOT NULL AND laufzeit IS NOT NULL AND ${GUELTIG}
			ORDER BY zeitpunkt DESC, shot.rowid DESC`
		)
		.all(packungId);
	return messbare
		.parse(zeilen)
		.filter(({ mahlgrad, mahlgradAbstand }) => mahlgrad === mitAbstand(grundwert, mahlgradAbstand));
}
