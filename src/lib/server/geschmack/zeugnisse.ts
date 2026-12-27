import { z } from 'zod';
import { datenbank } from '../datenbank';
import { darfAntworten, hatGueltigeShots } from './berechtigung';
import { hatGeantwortet, istVollstaendig, packungLesen, zeugnisLesen } from './zeugnis';

const NOCH_LEER = {
	stelle: null,
	kaufurteil: null,
	quelle: 'app' as const,
	kaufurteilQuelle: null,
	spaeterGesagt: false,
	wirdGefragt: true
};

export function zeugnisseVon(packungId: number) {
	const packung = packungLesen(packungId);
	if (!packung) return null;
	const personen = personenLesen().flatMap((kuerzel) => {
		const wahl = { kuerzel, packungId };
		const zeugnis = zeugnisLesen(wahl);
		if (!darfAntworten(wahl, packung, hatGeantwortet(zeugnis))) return [];
		const { wirdGefragt, ...antwort } = zeugnis ?? NOCH_LEER;
		return {
			kuerzel,
			...antwort,
			istVollstaendig: istVollstaendig(zeugnis),
			wirdGefragt: wirdGefragt && packung.leerAm !== null && hatGueltigeShots(wahl, 1)
		};
	});
	return { packungId, ...packung, personen };
}

function personenLesen(): string[] {
	return z
		.array(z.string())
		.parse(datenbank().prepare('SELECT kuerzel FROM person ORDER BY id').pluck().all());
}
