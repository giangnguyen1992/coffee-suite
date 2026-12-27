import { besteWechseln } from './beste';
import { ganzOderGarNicht } from './ganzOderGarNicht';
import { naechsteVersion } from './naechsteVersion';
import { gespeicherteLesen } from './rezeptversion';
import { gibtShot, GUELTIG } from './shot';
import { wartenderVorschlag } from './tippfindung';
import { wirdAngeboten } from './weggefallen';

export type Bestenansageergebnis =
	| { ergebnis: 'gespeichert' }
	| { ergebnis: 'unbekannte-version' | 'weggefallen' | 'nie-getrunken' | 'wartender-tipp' };

export function besteAufAnsage({
	rezeptversionId,
	jetzt
}: {
	rezeptversionId: number;
	jetzt: Date;
}): Bestenansageergebnis {
	return ganzOderGarNicht((): Bestenansageergebnis => {
		const [gewaehlte] = gespeicherteLesen('rezeptversion.id = ?', rezeptversionId);
		if (!gewaehlte) return { ergebnis: 'unbekannte-version' };
		if (!wirdAngeboten(gewaehlte)) return { ergebnis: 'weggefallen' };
		if (gewaehlte.istVersuch && wartenderVorschlag(gewaehlte)?.id === rezeptversionId) {
			return { ergebnis: 'wartender-tipp' };
		}
		if (!gibtShot(`rezeptversion_id = ? AND ${GUELTIG}`, rezeptversionId)) {
			return { ergebnis: 'nie-getrunken' };
		}
		const kommtDran = naechsteVersion(gewaehlte, jetzt)?.rezeptversion.id === rezeptversionId;
		if (!gewaehlte.istBeste || !kommtDran) besteWechseln(rezeptversionId, 'von-hand', jetzt);
		return { ergebnis: 'gespeichert' };
	});
}
