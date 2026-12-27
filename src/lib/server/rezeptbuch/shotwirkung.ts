import { besteWechseln } from './beste';
import type { Einmahlung } from './einmahlung';
import { OHNE_VERSUCHE } from './entdecker';
import { besteRezeptversion, rezeptversionLesen, type Gespeicherte } from './rezeptversion';
import { gibtShot, GUELTIG, shotVerlangen, type GespeicherterShot } from './shot';
import { shotAuswerten } from './shotAuswerten';
import { juengsterVergleichbarer } from './verlauf';
import { istVonHand } from './vonHand';
import { wurdeSeitdemEntschieden } from './wechsel';

const IST_SPAETER = `(zeitpunkt, shot.rowid) > (
	SELECT dieser.zeitpunkt, dieser.rowid FROM shot AS dieser WHERE dieser.id = ?
)`;

const AUS_DEM_REZEPT = `rezeptversion_id IN (SELECT id FROM rezeptversion WHERE rezept_id = ?)
	AND ${GUELTIG} AND ${OHNE_VERSUCHE} AND shot.id <> ?`;

export function besteDurchShot(
	{ id: shotId, am }: { id: string; am: Date },
	getrunkene: Gespeicherte,
	{ istErster, kannDuellGeben }: { istErster: boolean; kannDuellGeben: boolean }
): void {
	if (getrunkene.istVersuch) return;
	if (istErster) besteWechseln(getrunkene.id, 'start', am, { shotId });
	else if (!kannDuellGeben && istVonHand(getrunkene)) {
		besteWechseln(getrunkene.id, 'von-hand', am, { shotId });
	}
}

export function wirkungNachholen(id: string, einmahlungDavor: Einmahlung | null, jetzt: Date) {
	const shot = shotVerlangen(id);
	wechselNachholen(shot, einmahlungDavor);
	if (!wurdeAusgewertet(id) && !hatSpaeterenGemessenen(shot)) {
		shotAuswerten(id, shot.packungId, einmahlungDavor, jetzt);
	}
}

function wechselNachholen(
	{ id, rezeptversionId, zeitpunkt }: GespeicherterShot,
	einmahlungDavor: Einmahlung | null
): void {
	const getrunkene = rezeptversionLesen(rezeptversionId);
	const { rezeptId, istBeste } = getrunkene;
	const wurdeUeberholt =
		istBeste ||
		hatDuellOderWechsel(id) ||
		gibtShot(`${AUS_DEM_REZEPT} AND ${IST_SPAETER}`, rezeptId, id, id) ||
		wurdeSeitdemEntschieden(rezeptId, zeitpunkt);
	if (wurdeUeberholt) return;
	const warEingemahlen = einmahlungDavor !== null && einmahlungDavor.am <= zeitpunkt;
	besteDurchShot({ id, am: zeitpunkt }, getrunkene, {
		istErster: !gibtShot(AUS_DEM_REZEPT, rezeptId, id),
		kannDuellGeben:
			warEingemahlen && juengsterVergleichbarer(besteRezeptversion(rezeptId).id) !== null
	});
}

function hatDuellOderWechsel(id: string): boolean {
	return gibtShot(
		`id = ? AND (EXISTS (SELECT 1 FROM duell WHERE shot_id = shot.id)
			OR EXISTS (SELECT 1 FROM beste_wechsel WHERE shot_id = shot.id))`,
		id
	);
}

function wurdeAusgewertet(id: string): boolean {
	return gibtShot(
		`id = ? AND (EXISTS (SELECT 1 FROM uebliche_laufzeit WHERE shot_id = shot.id)
			OR EXISTS (SELECT 1 FROM packung WHERE eingemahlen_shot_id = shot.id)
			OR EXISTS (SELECT 1 FROM mahlgrad_vorschlag WHERE shot_id = shot.id))`,
		id
	);
}

function hatSpaeterenGemessenen({ id, packungId }: GespeicherterShot): boolean {
	return gibtShot(
		`packung_id = ? AND ertrag IS NOT NULL AND laufzeit IS NOT NULL AND ${GUELTIG}
			AND ${OHNE_VERSUCHE} AND ${IST_SPAETER}`,
		packungId,
		id
	);
}
