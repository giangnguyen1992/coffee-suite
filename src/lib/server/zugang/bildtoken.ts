import { createHmac } from 'node:crypto';
import { MINUTE } from '#lib/dauer.ts';
import { mcpSchluesselLesen } from '../umgebung';
import { gleich } from './vergleich';

export const BILDTOKEN_MINUTEN = 10;

const OHNE_BILD = 'ohne';

// Das Token nennt den Stand des Bildes, den es ersetzen darf. Nach dem Hochladen
// stimmt er nicht mehr, deshalb gilt es nur einmal, auch ohne Liste der benutzten.
type Bildstand = { bohneId: number; bildVom: Date | null };

export function bildtokenAusstellen({ bohneId, bildVom }: Bildstand, jetzt: Date): string {
	const ablauf = jetzt.getTime() + BILDTOKEN_MINUTEN * MINUTE;
	return signiert([bohneId, bildVom?.getTime() ?? OHNE_BILD, ablauf].join('.'));
}

export function bildtokenLesen(token: string, jetzt: Date): Bildstand | null {
	const inhalt = token.slice(0, token.lastIndexOf('.'));
	if (!gleich(token, signiert(inhalt))) return null;

	const [bohneId, stand, ablauf] = inhalt.split('.');
	if (jetzt.getTime() > Number(ablauf)) return null;
	return {
		bohneId: Number(bohneId),
		bildVom: stand === OHNE_BILD ? null : new Date(Number(stand))
	};
}

function signiert(inhalt: string): string {
	const signatur = createHmac('sha256', mcpSchluesselLesen())
		.update(`bild.${inhalt}`)
		.digest('base64url');
	return `${inhalt}.${signatur}`;
}
