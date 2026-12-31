import { z } from 'zod';
import { datenbank } from '../datenbank';
import { juengstesDuell, type alsNaechstesTrinken, type Wartegrund } from './duell';
import { DUELLURTEILE, ENTSCHIEDENE_FOLGEN } from './duellregel';
import { gewannAlsVersuch, OHNE_VERSUCHE } from './entdecker';
import { ertragVon, mengeBeurteilen } from './mengenregel';
import type { mengenhinweisLesen } from './mengenhinweis';
import { befragbareLesen, reglerDerBesten } from './regler';
import { angabenVon, gespeicherteLesen, type Gespeicherte } from './rezeptversion';
import { GUELTIG } from './shot';
import { artVon } from './startwerte';
import { tippNachRegeln, type EntschiedenesDuell, type Regelergebnis } from './tippregel';
import { WECHSEL_GILT } from './wechselregel';

const ENTSCHIEDENE_IN_SQL = ENTSCHIEDENE_FOLGEN.map((folge) => `'${folge}'`).join(', ');
const ENTSCHIEDEN = `${GUELTIG} AND folge IN (${ENTSCHIEDENE_IN_SQL})`;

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

const siege = z.object({
	wechselId: z.number(),
	neueId: z.number().nullable(),
	verglicheneId: z.number().nullable()
});

type Wartender = NonNullable<ReturnType<typeof wartenderVersuch>>;
export type Claudetipp = NonNullable<ReturnType<typeof claudetippAus>>;
export type Entdecker = NonNullable<ReturnType<typeof entdeckerAus>>;

export type Tipp =
	| Exclude<Regelergebnis, { art: 'regler-fehlen' }>
	| Claudetipp
	| { art: 'duell-offen'; shotId: string }
	| { art: 'regler-fehlen'; shotId: string | null };

export function wartenderVersuch(beste: Pick<Gespeicherte, 'rezeptId'>) {
	const [juengster] = gespeicherteLesen(
		"rezept_id = ? AND rezeptversion.herkunft IN ('tipp-claude', 'entdecker-claude', 'entdecker')",
		beste.rezeptId
	);
	if (!juengster || juengster.istBeste) return null;
	const { herkunft, istVersuch } = juengster;
	if (herkunft !== 'tipp-claude' && !istVersuch) return null;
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
	return erledigt ? null : { ...angabenVon(juengster), herkunft };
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

export function claudetippAus(wartender: Wartender | null, beste: Gespeicherte) {
	if (wartender?.herkunft !== 'tipp-claude') return null;
	const kennung = `claude-${beste.id}-${wartender.id}`;
	return { art: 'tipp' as const, von: 'claude' as const, kennung, ...werteVon(wartender) };
}

export function entdeckerAus(
	wartender: Wartender | null,
	beste: Gespeicherte,
	wartet: Wartegrund | null
) {
	if (!wartender?.istVersuch) return null;
	const { id, herkunft, erwarteteLaufzeit } = wartender;
	return {
		kennung: `entdecker-${beste.id}-${id}`,
		...werteVon(wartender),
		erwarteteLaufzeit,
		vonClaude: herkunft === 'entdecker-claude',
		wartet
	};
}

function werteVon({ id: rezeptversionId, begruendung, ...version }: Wartender) {
	const { dosis, verhaeltnis, ertrag, temperatur, druckverlauf, mahlgrad } = version;
	return {
		rezeptversionId,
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
	const { wechselId, neueId, verglicheneId } = siege.parse(
		datenbank()
			.prepare(
				`SELECT beste_wechsel.id AS wechselId, neuer.rezeptversion_id AS neueId,
					verglichener.rezeptversion_id AS verglicheneId
				FROM beste_wechsel
				LEFT JOIN duell ON duell.id = duell_id
				LEFT JOIN shot AS neuer ON neuer.id = duell.shot_id
				LEFT JOIN shot AS verglichener ON verglichener.id = vergleichs_shot_id
				WHERE beste_wechsel.rezeptversion_id = ? AND ${WECHSEL_GILT}
				ORDER BY gewechselt_am DESC, beste_wechsel.id DESC LIMIT 1`
			)
			.get(besteId)
	);
	if (neueId === null || verglicheneId === null || gewannAlsVersuch(neueId, wechselId)) return null;
	return { verglichene: versionAus(versionen, verglicheneId) };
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
			WHERE rezept_id = ? AND ${ENTSCHIEDEN} AND ${OHNE_VERSUCHE}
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
