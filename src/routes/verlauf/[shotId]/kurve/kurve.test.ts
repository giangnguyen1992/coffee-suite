import { readdirSync, readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbankStarten } from '#lib/server/datenbank/index.ts';
import { datenbankSchliessen } from '#lib/server/datenbank/vorbereitung.ts';
import { shotAendern, shotEintragen } from '#lib/server/rezeptbuch/index.ts';
import {
	erstesRezept,
	neueBeste,
	offeneBohne,
	VON_HAND
} from '#lib/server/rezeptbuch/vorbereitung.ts';
import { kurveZuschneiden } from '#lib/shot/kurve.ts';
import { erkennen, type Messpunkt } from '#lib/waage/erkennung.ts';
import { kurveSchema } from '../../../../simulierte-waage/kurvendatei.ts';
import { GET } from './+server';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(datenbankSchliessen);

const ordner = new URL('../../../../lib/waage/kurven/', import.meta.url);

const aufnahmen = readdirSync(ordner)
	.filter((datei) => datei.startsWith('shot-2026'))
	.map((datei) => {
		const inhalt: unknown = JSON.parse(readFileSync(new URL(datei, ordner), 'utf8'));
		const { zielmenge, ...aufnahme } = kurveSchema.parse(inhalt);
		const punkte = aufnahme.punkte.map(([ms, gramm]): Messpunkt => [ms, gramm]);
		return { zielmenge, punkte, fertig: fertigesIn(punkte, zielmenge) };
	});

test('jede echte Aufnahme kommt bis auf den Titel als Testfall der Waage zurück', async () => {
	const { bohneId, packungId } = offeneBohne();
	const { beste } = erstesRezept('G', bohneId, 'milchgetraenk');
	const rezeptversionId = neueBeste(beste.id, { ...beste, dosis: 18, verhaeltnis: 2, abstand: 0 });
	const zeitpunkt = new Date('2026-12-24T09:19:27.122Z');
	const eintragen = (id: string, werte: Partial<Parameters<typeof shotEintragen>[0]>) =>
		shotEintragen({
			...VON_HAND,
			id,
			rezeptversionId,
			packungId,
			bestellungId: null,
			zeitpunkt,
			jetzt: zeitpunkt,
			...werte
		});

	const mitShot = aufnahmen.flatMap(({ fertig, ...eine }) => (fertig ? [{ ...eine, fertig }] : []));
	expect(mitShot).toHaveLength(3);
	for (const [nummer, { punkte, zielmenge, fertig }] of mitShot.entries()) {
		const id = `aufnahme-${nummer}`;
		const { ertrag, laufzeit, beginn } = fertig;
		eintragen(id, {
			ertrag,
			laufzeit,
			sekundenDisplay: 20,
			werteVon: 'waage',
			kurve: kurveZuschneiden(punkte, beginn)
		});
		shotAendern({ id, keinShot: nummer === 1, mahlgrad: 16.5 });

		const antwort = await abrufen(id);
		expect(antwort.status).toBe(200);
		expect(antwort.headers.get('Content-Disposition')).toBe(
			'attachment; filename="bohnzo-2026-12-24T09-19-27.json"'
		);
		const text = await antwort.text();
		const datei = kurveSchema.omit({ titel: true }).parse(JSON.parse(text));
		expect(datei.zielmenge).toBe(zielmenge);
		const gelesene = datei.punkte.map(([ms, gramm]): Messpunkt => [ms, gramm]);
		expect(fertigesIn(gelesene, datei.zielmenge)).toMatchObject({ ertrag, laufzeit });
		expect(erkennen(gelesene, datei.zielmenge)).toEqual(datei.erwartet);
		expect(JSON.parse(text)).toMatchObject({
			id: 'bohnzo-2026-12-24T09-19-27',
			angaben: {
				mahlgrad: 16.5,
				dosis: 18,
				ertrag,
				laufzeit,
				sekundenDisplay: 20,
				werteVon: 'waage',
				keinShot: nummer === 1,
				verunglueckt: false
			}
		});
		expect(text).not.toMatch(/Giang|kuerzel/);
	}

	eintragen('ohne-kurve', { ertrag: 36 });
	for (const id of ['ohne-kurve', 'unbekannt']) expect((await abrufen(id)).status).toBe(404);
});

function fertigesIn(punkte: Messpunkt[], zielmenge: number) {
	return erkennen(punkte, zielmenge).find((ereignis) => ereignis.art === 'fertig');
}

async function abrufen(shotId: string) {
	return GET({ params: { shotId } } as Parameters<typeof GET>[0]);
}
