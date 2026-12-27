import { z } from 'zod';
import { datenbank } from '../datenbank';
import { juengstesDuell, type alsNaechstesTrinken } from './duell';
import { DUELLURTEILE, ENTSCHIEDENE_FOLGEN } from './duellregel';
import { ertragVon, mengeBeurteilen } from './mengenregel';
import type { mengenhinweisLesen } from './mengenhinweis';
import { befragbareLesen, reglerDerBesten } from './regler';
import { angabenVon, gespeicherteLesen, type Gespeicherte } from './rezeptversion';
import { GUELTIG } from './shot';
import { artVon } from './startwerte';
import { tippNachRegeln, type EntschiedenesDuell, type Regelergebnis } from './tippregel';
import { WECHSEL_GILT } from './wechsel';

const FOLGEN = ENTSCHIEDENE_FOLGEN.map((folge) => `'${folge}'`).join(', ');
const ENTSCHIEDEN = `${GUELTIG} AND folge IN (${FOLGEN})`;

const entschiedene = z.array(
	z.object({
		neueId: z.number(),
		verglicheneId: z.number(),
		urteil: z.enum(DUELLURTEILE),
		folge: z.enum(ENTSCHIEDENE_FOLGEN),
		staerke: z.number().nullable(),
		geschmack: z.number().nullable()
	})
);

export type Claudetipp = ReturnType<typeof alsClaudetipp>;

export type Tipp =
	| Exclude<Regelergebnis, { art: 'regler-fehlen' }>
	| Claudetipp
	| { art: 'duell-offen'; shotId: string }
	| { art: 'regler-fehlen'; shotId: string | null };

export function stehenderTippVonClaude(beste: Gespeicherte): Claudetipp | null {
	const [juengster] = gespeicherteLesen(
		"rezept_id = ? AND rezeptversion.herkunft = 'tipp-claude'",
		beste.rezeptId
	);
	if (!juengster || juengster.istBeste) return null;
	const erledigt = datenbank()
		.prepare(
			`SELECT 1 FROM rezeptversion AS tipp WHERE id = ? AND (
				abgelehnt_am IS NOT NULL
				OR EXISTS (
					SELECT 1 FROM duell JOIN shot ON shot.id = shot_id
					WHERE rezeptversion_id = tipp.id AND ${ENTSCHIEDEN}
				)
				OR EXISTS (
					SELECT 1 FROM beste_wechsel JOIN rezeptversion AS andere ON andere.id = rezeptversion_id
					WHERE andere.rezept_id = tipp.rezept_id AND andere.id <> tipp.id
						AND grund IN ('duell', 'neues-ziel') AND ${WECHSEL_GILT}
						AND gewechselt_am > tipp.angelegt_am
				)
			)`
		)
		.get(juengster.id);
	return erledigt ? null : alsClaudetipp(juengster, beste);
}

export function tippFinden({
	beste,
	claudetipp,
	alsNaechstes,
	mengenhinweis,
	jetzt
}: {
	beste: Gespeicherte;
	claudetipp: Claudetipp | null;
	alsNaechstes: ReturnType<typeof alsNaechstesTrinken>;
	mengenhinweis: ReturnType<typeof mengenhinweisLesen>;
	jetzt: Date;
}): Tipp | null {
	if (alsNaechstes && alsNaechstes.rezeptversionId === beste.id) return null;
	if (claudetipp) return claudetipp;
	if (alsNaechstes || mengenhinweis) return null;
	const letztes = juengstesDuell(beste.rezeptId, jetzt);
	if (letztes?.zustand === 'offen') return { art: 'duell-offen', shotId: letztes.shotId };

	const versionen = gespeicherteLesen('rezept_id = ?', beste.rezeptId);
	const ergebnis = tippNachRegeln({
		beste,
		art: artVon(beste.getraenk),
		regler: reglerDerBesten(beste),
		sieg: siegLesen(beste.id, versionen),
		duelle: entschiedeneLesen(beste.rezeptId, versionen)
	});
	if (ergebnis.art !== 'regler-fehlen') return ergebnis;
	const [befragbarer] = befragbareLesen('shot.rezeptversion_id = ?', jetzt, beste.id);
	const zaehlt =
		befragbarer && mengeBeurteilen(befragbarer.ertrag, ertragVon(beste)) === 'getroffen';
	return { art: 'regler-fehlen', shotId: zaehlt ? befragbarer.shotId : null };
}

function alsClaudetipp(version: Gespeicherte, beste: Gespeicherte) {
	const { id, dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad, begruendung } =
		angabenVon(version);
	return {
		art: 'tipp' as const,
		von: 'claude' as const,
		kennung: `claude-${beste.id}-${id}`,
		rezeptversionId: id,
		begruendung,
		dosis,
		verhaeltnis,
		ertrag,
		temperatur,
		druckverlauf,
		mahlgrad
	};
}

function siegLesen(besteId: number, versionen: Gespeicherte[]) {
	const verglicheneId = z
		.number()
		.nullish()
		.parse(
			datenbank()
				.prepare(
					`SELECT verglichener.rezeptversion_id
				FROM beste_wechsel
				LEFT JOIN duell ON duell.id = duell_id
				LEFT JOIN shot AS verglichener ON verglichener.id = vergleichs_shot_id
				WHERE beste_wechsel.rezeptversion_id = ? AND ${WECHSEL_GILT}
				ORDER BY gewechselt_am DESC, beste_wechsel.id DESC LIMIT 1`
				)
				.pluck()
				.get(besteId)
		);
	return typeof verglicheneId === 'number'
		? { verglichene: versionAus(versionen, verglicheneId) }
		: null;
}

function entschiedeneLesen(rezeptId: number, versionen: Gespeicherte[]): EntschiedenesDuell[] {
	const zeilen = datenbank()
		.prepare(
			`SELECT shot.rezeptversion_id AS neueId, verglichener.rezeptversion_id AS verglicheneId,
				urteil, folge, shot.staerke, shot.geschmack
			FROM duell
			JOIN shot ON shot.id = shot_id
			JOIN shot AS verglichener ON verglichener.id = vergleichs_shot_id
			JOIN rezeptversion ON rezeptversion.id = shot.rezeptversion_id
			WHERE rezept_id = ? AND ${ENTSCHIEDEN}
			ORDER BY shot.zeitpunkt DESC, shot.rowid DESC`
		)
		.all(rezeptId);
	return entschiedene.parse(zeilen).map(({ neueId, verglicheneId, urteil, folge, ...regler }) => ({
		neue: versionAus(versionen, neueId),
		verglichene: versionAus(versionen, verglicheneId),
		urteil,
		folge,
		regler
	}));
}

function versionAus(versionen: Gespeicherte[], id: number): Gespeicherte {
	const gesuchte = versionen.find((version) => version.id === id);
	if (!gesuchte) throw new Error(`Die Rezeptversion ${id} gehört zu einem anderen Rezept`);
	return gesuchte;
}
