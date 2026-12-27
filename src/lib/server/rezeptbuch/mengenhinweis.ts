import { duell } from './duell';
import { OHNE_VERSUCHE } from './entdecker';
import { mengeBeurteilen, mengengrundFinden } from './mengenregel';
import { rezeptversion } from './rezeptversion';
import { GUELTIG, juengsteLesen } from './shot';
import { ueblicheLaufzeit } from './ueblicheLaufzeit';
import { offenerVorschlag } from './vorschlag';
import { zeitBeurteilen } from './zeitregel';

export function mengenhinweisLesen(rezeptId: number, packungId: number, jetzt: Date) {
	const [shot] = juengsteLesen(1, `rezept.id = ? AND ${GUELTIG} AND ${OHNE_VERSUCHE}`, rezeptId);
	if (!shot || shot.packungId !== packungId) return null;
	const { id: shotId, rezeptversionId, ertrag, laufzeit } = shot;
	const getrunkene = rezeptversion(rezeptversionId);
	if (!getrunkene || getrunkene.mahlgrad !== shot.mahlgrad) return null;
	const menge = mengeBeurteilen(ertrag, getrunkene.ertrag);
	if (menge === 'getroffen' || duell(shotId, jetzt)?.folge === 'neues-ziel') return null;

	const { zeit } =
		ertrag === null || laufzeit === null
			? { zeit: 'ohne-urteil' as const }
			: zeitBeurteilen({
					shot: { ertrag, laufzeit },
					uebliche: ueblicheLaufzeit(rezeptversionId, shotId),
					eingemahlen: true
				});
	const striche = offenerVorschlag(packungId)?.striche ?? 0;
	return { shotId, menge, grund: mengengrundFinden(menge, zeit, striche) };
}
