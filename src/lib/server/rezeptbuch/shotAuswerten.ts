import { z } from 'zod';
import { datenbank } from '../datenbank';
import { grundwertBeimEinmahlen, letzteAenderung, mitAbstand, type Aenderung } from './grundwert';
import { einmahlen, packungLesen } from './packung';
import { GUELTIG } from './shot';
import { ueblicheLaufzeit, ueblicheLaufzeitSetzen } from './ueblicheLaufzeit';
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

export function shotAuswerten(shotId: string, packungId: number, jetzt: Date): void {
	const { eingemahlenAm, leerAm } = packungLesen(packungId);
	const letzte = letzteAenderung(packungId);
	if (leerAm !== null || !letzte) return;
	const [shot, ...davor] = vergleichbareLesen(packungId, letzte.auf);
	if (shot?.id !== shotId) return;

	const urteil = zeitBeurteilen({
		shot,
		uebliche: ueblicheLaufzeit(shot.rezeptversionId),
		eingemahlen: eingemahlenAm !== null
	});
	if (urteil.zeit === 'ohne-urteil') {
		ueblicheLaufzeitSetzen(shotId, 'erster', jetzt);
		return;
	}
	offenenBeenden(packungId, 'erledigt');

	const urteile = urteileDavor(davor, packungId, letzte.auf);
	const frischVerstellt = istFrischVerstellt(eingemahlenAm, letzte, urteile);
	if (urteil.zeit === 'passt') {
		if (eingemahlenAm === null) {
			einmahlen({ packungId, grund: 'shot', shotId, jetzt });
			ueblicheLaufzeitSetzen(shotId, 'einmahlen', jetzt);
		} else if (frischVerstellt) {
			ueblicheLaufzeitSetzen(shotId, 'verstellen', jetzt);
		}
		return;
	}
	const { zeit: begruendung, striche } = urteil;
	const voriges = urteile.find(({ zeit }) => zeit !== 'ohne-urteil');
	if (eingemahlenAm === null || frischVerstellt || voriges?.zeit === begruendung) {
		vorschlagen({ packungId, shotId, striche, begruendung, jetzt });
	}
}

export function istMitgerueckt(packungId: number): boolean {
	const letzte = letzteAenderung(packungId);
	if (!letzte) return false;
	const urteile = urteileDavor(vergleichbareLesen(packungId, letzte.auf), packungId, letzte.auf);
	return istFrischVerstellt(packungLesen(packungId).eingemahlenAm, letzte, urteile);
}

function istFrischVerstellt(
	eingemahlenAm: Date | null,
	letzte: Aenderung,
	urteile: Urteil[]
): boolean {
	return (
		eingemahlenAm !== null &&
		letzte.geaendertAm > eingemahlenAm &&
		!urteile.some(({ zeit }) => zeit === 'passt')
	);
}

function urteileDavor(davor: Vergleichbarer[], packungId: number, grundwert: number): Urteil[] {
	const { eingemahlenAm, eingemahlenShotId } = packungLesen(packungId);
	const ohneShotBestaetigt =
		eingemahlenAm !== null &&
		eingemahlenShotId === null &&
		grundwertBeimEinmahlen(packungId) === grundwert;
	if (!ohneShotBestaetigt) return davor.map(damaligesUrteil);
	const seitdem = davor.filter(({ zeitpunkt }) => zeitpunkt > eingemahlenAm);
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
				EXISTS (SELECT 1 FROM uebliche_laufzeit WHERE shot_id = shot.id AND grund <> 'erster')
					AS hatGepasst
			FROM shot JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
			WHERE packung_id = ? AND ertrag IS NOT NULL AND laufzeit IS NOT NULL AND ${GUELTIG}
			ORDER BY zeitpunkt DESC, shot.rowid DESC`
		)
		.all(packungId);
	return messbare
		.parse(zeilen)
		.filter(({ mahlgrad, mahlgradAbstand }) => mahlgrad === mitAbstand(grundwert, mahlgradAbstand));
}
