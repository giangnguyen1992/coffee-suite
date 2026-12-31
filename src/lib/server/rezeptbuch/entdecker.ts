import { datenbank } from '../datenbank';
import { jaNein } from '../datenbank/spalten';
import { WECHSEL_GILT } from './wechselregel';
import { type Herkunft } from './werte';

const HERKUENFTE = ['entdecker-claude', 'entdecker'] as const satisfies Herkunft[];
const AUS_DEM_ENTDECKER_MODUS = `rezeptversion.herkunft IN (${HERKUENFTE.map((eine) => `'${eine}'`).join(', ')})`;

export const IST_VERSUCH = nieGewonnen('TRUE');

export function keinVersuch(versionsspalte: string): string {
	return `${versionsspalte} NOT IN (SELECT rezeptversion.id FROM rezeptversion WHERE ${IST_VERSUCH})`;
}

export const OHNE_VERSUCHE = keinVersuch('shot.rezeptversion_id');

export function gewannAlsVersuch(rezeptversionId: number, wechselId: number): boolean {
	return jaNein.parse(
		datenbank()
			.prepare(
				`SELECT EXISTS (
					SELECT 1 FROM rezeptversion
					WHERE id = ? AND ${nieGewonnen('beste_wechsel.id < ?')}
				)`
			)
			.pluck()
			.get(rezeptversionId, wechselId)
	);
}

function nieGewonnen(wechsel: string): string {
	return `(${AUS_DEM_ENTDECKER_MODUS} AND NOT EXISTS (
		SELECT 1
		FROM beste_wechsel
		LEFT JOIN shot AS entscheidender ON entscheidender.id = beste_wechsel.shot_id
		WHERE rezeptversion.id IN (beste_wechsel.rezeptversion_id, entscheidender.rezeptversion_id)
			AND ${WECHSEL_GILT} AND ${wechsel}
	))`;
}
