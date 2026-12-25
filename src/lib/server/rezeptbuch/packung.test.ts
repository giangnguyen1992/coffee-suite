import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import { packungenLoeschen, packungOeffnen, packungSpeichern } from './index';
import { bohneAnlegen, JETZT, MINUTE, nach, offeneBohne } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type Antworten = Parameters<typeof packungOeffnen>[0]['andere'];

const zeiten = () =>
	Object.fromEntries(
		datenbank()
			.prepare('SELECT id, geoeffnet_am, leer_am FROM packung')
			.raw()
			.all()
			.map((zeile) => zeile as [number, string | null, string | null])
			.map(([id, ...wann]) => [id, wann.map((text) => text && new Date(text))])
	);

test('beim Aufmachen zählt, was mit den anderen offenen Packungen ist, und ohne Antwort ändert sich nichts', () => {
	const alte = offeneBohne();
	const dritte = offeneBohne();
	const imSchrank = packungSpeichern({ bohneId: alte.bohneId, jetzt: JETZT });
	const geloeschte = offeneBohne();
	packungenLoeschen({ bohneId: geloeschte.bohneId });
	const neue = packungSpeichern({ bohneId: bohneAnlegen(), jetzt: JETZT });
	const uebernaechste = packungSpeichern({ bohneId: bohneAnlegen(), jetzt: JETZT });
	const oeffnen = (packungId: number, andere: Antworten, minuten: number) =>
		packungOeffnen({ packungId, andere, jetzt: nach(minuten * MINUTE) });
	const antwort = (packungId: number, istLeer: boolean) => ({ packungId, istLeer });

	const vorher = zeiten();
	expect(vorher[alte.packungId]).toEqual([JETZT, null]);
	expect(oeffnen(neue, [], 1)).toBe('andere-offen');
	expect(oeffnen(neue, [antwort(alte.packungId, true)], 1)).toBe('andere-offen');
	const nurDritte = [antwort(dritte.packungId, true)];
	expect(oeffnen(imSchrank, nurDritte, 1)).toBe('andere-offen');
	expect(oeffnen(imSchrank, [antwort(alte.packungId, false), ...nurDritte], 1)).toBe(
		'andere-offen'
	);
	expect(zeiten()).toEqual(vorher);

	const wechsel = [
		antwort(alte.packungId, true),
		antwort(dritte.packungId, false),
		antwort(geloeschte.packungId, true)
	];
	const gewechselt = {
		...vorher,
		[alte.packungId]: [JETZT, nach(2 * MINUTE)],
		[neue]: [nach(2 * MINUTE), null]
	};
	for (const minuten of [2, 3]) {
		expect(oeffnen(neue, wechsel, minuten)).toBe('geoeffnet');
		expect(zeiten()).toEqual(gewechselt);
	}
	expect(oeffnen(alte.packungId, [], 4)).toBe('ueberholt');
	expect(oeffnen(uebernaechste, wechsel, 4)).toBe('andere-offen');
	expect(zeiten()).toEqual(gewechselt);

	expect(oeffnen(neue, nurDritte, 5)).toBe('geoeffnet');
	expect(zeiten()).toEqual({
		...gewechselt,
		[dritte.packungId]: [JETZT, nach(5 * MINUTE)]
	});
});
