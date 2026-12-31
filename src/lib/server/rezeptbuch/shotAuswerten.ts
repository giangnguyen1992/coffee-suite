import { z } from 'zod';
import { datenbank } from '../datenbank';
import { jaNein, zeitpunktAusText } from '../datenbank/spalten';
import { einmahlungLesen, type Einmahlung } from './einmahlung';
import { OHNE_VERSUCHE } from './entdecker';
import { grundwertBeimEinmahlen, letzteAenderung, mitAbstand, type Aenderung } from './grundwert';
import { einmahlen, packungLesen } from './packung';
import { GUELTIG } from './shot';
import { HAT_GEPASST, ueblicheLaufzeit, ueblicheLaufzeitSetzen } from './ueblicheLaufzeit';
import {
	offenenBeenden,
	raetClaudeSchonDazu,
	vorschlagSpeichern,
	type Vorschlag
} from './vorschlag';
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
	const auswertung = leerAm === null ? auswerten(shotId, packungId, einmahlungDavor) : null;
	if (!auswertung) return;
	const { zeit, frischVerstellt, vorschlag } = auswertung;
	if (zeit === 'ohne-urteil') {
		ueblicheLaufzeitSetzen(shotId, 'erster', jetzt);
		return;
	}
	if (zeit !== 'passt' && raetClaudeSchonDazu(packungId, zeit)) return;
	offenenBeenden(packungId, 'erledigt');

	if (zeit === 'passt') {
		if (einmahlungDavor === null) {
			einmahlen({ packungId, grund: 'shot', shotId, jetzt });
			ueblicheLaufzeitSetzen(shotId, 'einmahlen', jetzt);
		} else if (frischVerstellt) {
			ueblicheLaufzeitSetzen(shotId, 'verstellen', jetzt);
		}
	} else if (vorschlag) {
		vorschlagSpeichern({ packungId, shotId, herkunft: 'app', ...vorschlag, jetzt });
	}
}

export function traegtVorschlag(
	packungId: number,
	{ shotId, striche, begruendung }: Vorschlag
): boolean {
	const auswertung =
		shotId === null ? null : auswerten(shotId, packungId, einmahlungLesen(packungId));
	const heutiger = auswertung?.vorschlag;
	return heutiger?.striche === striche && heutiger.begruendung === begruendung;
}

function auswerten(shotId: string, packungId: number, einmahlungDavor: Einmahlung | null) {
	const letzte = letzteAenderung(packungId);
	if (!letzte) return null;
	const [shot, ...davor] = vergleichbareLesen(packungId, letzte.auf, shotId);
	if (shot?.id !== shotId) return null;

	const urteil = zeitBeurteilen({
		shot,
		uebliche: ueblicheLaufzeit(shot.rezeptversionId, shotId),
		eingemahlen: einmahlungDavor !== null
	});
	const urteile = urteileDavor(davor, packungId, einmahlungDavor, letzte.auf);
	const frischVerstellt = istFrischVerstellt(einmahlungDavor, letzte, urteile);
	const { zeit } = urteil;
	if (zeit === 'ohne-urteil' || zeit === 'passt') return { zeit, frischVerstellt, vorschlag: null };

	const voriges = urteile.find((eines) => eines.zeit !== 'ohne-urteil');
	const istFaellig = einmahlungDavor === null || frischVerstellt || voriges?.zeit === zeit;
	return {
		zeit,
		frischVerstellt,
		vorschlag: istFaellig ? { striche: urteil.striche, begruendung: zeit } : null
	};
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

function vergleichbareLesen(
	packungId: number,
	grundwert: number,
	bisShotId: string | null = null
): Vergleichbarer[] {
	const zeilen = datenbank()
		.prepare(
			`SELECT shot.id, rezeptversion_id AS rezeptversionId, zeitpunkt, mahlgrad,
				mahlgrad_abstand AS mahlgradAbstand, ertrag, laufzeit,
				${HAT_GEPASST} AS hatGepasst
			FROM shot JOIN rezeptversion ON rezeptversion.id = rezeptversion_id
			WHERE packung_id = @packungId AND ertrag IS NOT NULL AND laufzeit IS NOT NULL
				AND ${OHNE_VERSUCHE} AND ((${GUELTIG}) OR (shot.id = @bisShotId AND shot.nur_verlauf = 0))
				AND (@bisShotId IS NULL
					OR shot.rowid <= (SELECT rowid FROM shot WHERE id = @bisShotId))
			ORDER BY zeitpunkt DESC, shot.rowid DESC`
		)
		.all({ packungId, bisShotId });
	return messbare
		.parse(zeilen)
		.filter(({ mahlgrad, mahlgradAbstand }) => mahlgrad === mitAbstand(grundwert, mahlgradAbstand));
}
