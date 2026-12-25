import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { simulierteFellowStarten, type SimulierteFellow } from '../../../simulierte-fellow';
import {
	ansprechen,
	imZeitraffer,
	vorspulen,
	zeitStellen
} from '../../../simulierte-fellow/vorbereitung';
import { loeschen } from '../bohnenkatalog';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	bestellungBeenden,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	shotEintragen,
	ueberblick
} from '../rezeptbuch';
import {
	MINUTE,
	MUTIG,
	nach,
	neueBeste,
	offeneBohne,
	rezeptAn,
	startvorschlagAnlegen,
	STUNDE,
	VON_HAND
} from '../rezeptbuch/vorbereitung';
import { antippen, stand } from './index';

let fellow: SimulierteFellow;
let maschine: Awaited<ReturnType<typeof ansprechen>>;

beforeEach(async () => {
	await datenbankStarten(':memory:');
	zeitStellen();
	const uhr = () => performance.now();
	fellow = await simulierteFellowStarten({ port: 0, tempo: 'gemessen', uhr });
	maschine = await ansprechen(fellow.adresse);
	vi.stubEnv('BOHNZO_ORT', undefined);
	vi.stubEnv('FELLOW_HOST', fellow.adresse);
	vi.stubEnv('FELLOW_EMAIL', 'erfunden@example.invalid');
	vi.stubEnv('FELLOW_PASSWORT', 'erfunden');
});

afterEach(async () => {
	vi.useRealTimers();
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
	datenbank().close();
	await fellow.beenden();
});

const FRUEH = nach(24 * STUNDE);
const um = (minuten: number) => new Date(FRUEH.getTime() + minuten * MINUTE);

type Tipp = Parameters<typeof antippen>[0];

const tippen = (bohneId: number, weiteres: Partial<Tipp> = {}) =>
	antippen({ kuerzel: 'G', getraenk: 'flat-white', bohneId, jetzt: FRUEH, ...weiteres });
const getippt = (...eingabe: Parameters<typeof tippen>) => imZeitraffer(tippen(...eingabe));

async function aufDerMaschine() {
	const { activeProfileId } = await maschine.geraet();
	return (await maschine.profile()).find(({ id }) => id === activeProfileId);
}

test('das beste Rezept gilt erst als aktiv, wenn Fellow es bestätigt, und höchstens 30 Minuten', async () => {
	const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	datenbank().close();
	await datenbankStarten(join(ordner, 'bohnzo.sqlite'));
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { getraenk: 'flat-white' });
	giang.stellen(20);
	const { beste } = giang.stand();
	neueBeste(beste.id, { ...beste, dosis: 17, abstand: 1.5 });

	expect(stand(FRUEH).dran).toBeNull();
	const tipp = tippen(bohneId);
	const dran = {
		id: 2,
		kuerzel: 'G',
		name: 'Giang',
		getraenk: 'flat-white',
		bohne: 'Nordlicht',
		freiIn: 30 * MINUTE,
		mahlgrad: { art: 'eingetragen', wert: 21.5 },
		dosis: 17,
		ertrag: 30.6,
		temperatur: 92,
		startquelle: null
	};
	expect(stand(FRUEH).dran).toEqual({ ...dran, uebertragung: 'uebertraegt' });
	await vorspulen(2500);
	expect(stand(FRUEH).dran?.uebertragung).toBe('uebertraegt');
	const antwort = await imZeitraffer(tipp);
	expect(antwort).toMatchObject({ ergebnis: 'aktiv', stand: stand(FRUEH) });
	expect(antwort.stand.dran).toEqual({ ...dran, uebertragung: 'aktiv' });
	expect(await aufDerMaschine()).toMatchObject({ title: 'G Flat White', dose: 17 });

	expect(stand(um(29)).dran).toEqual({ ...dran, uebertragung: 'aktiv', freiIn: MINUTE });
	expect(stand(um(30)).dran).toBeNull();

	vi.resetModules();
	const neueDatenbank = await import('../datenbank');
	await neueDatenbank.datenbankStarten(datenbank().name);
	const neueTheke = await import('./index');
	expect(neueTheke.stand(FRUEH).dran).toEqual({ ...dran, uebertragung: 'ungewiss' });
	neueDatenbank.datenbank().close();
	rmSync(ordner, { recursive: true });
});

test('ist jemand dran, übernimmt nur, wer genau diese Bestellung nennt', async () => {
	const { bohneId } = offeneBohne();
	const zustaende = () =>
		ueberblick(FRUEH).flatMap(({ bestellungen }) =>
			bestellungen.map(({ kuerzel, getraenk, zustand }) => `${kuerzel} ${getraenk} ${zustand}`)
		);
	await getippt(bohneId, { kuerzel: 'H', getraenk: 'cappuccino' });

	const bisher = fellow.anfragen.length;
	const besetzt = await getippt(bohneId);
	expect(besetzt).toMatchObject({
		ergebnis: 'besetzt',
		bestellung: { id: 1, kuerzel: 'H', getraenk: 'cappuccino', angetipptAm: FRUEH },
		stand: { dran: { id: 1, name: 'Helena', uebertragung: 'aktiv' } }
	});
	expect(fellow.anfragen).toHaveLength(bisher);

	expect(await getippt(bohneId, { uebernehmen: 1 })).toMatchObject({
		ergebnis: 'aktiv',
		stand: { dran: { id: 2, name: 'Giang' } }
	});
	expect(zustaende()).toEqual(['G flat-white aktiv', 'H cappuccino nachtragen']);

	await getippt(bohneId, { getraenk: 'latte' });
	expect(await getippt(bohneId, { kuerzel: 'H', uebernehmen: 2 })).toMatchObject({
		ergebnis: 'besetzt',
		bestellung: { id: 3, kuerzel: 'G', getraenk: 'latte' }
	});

	bestellungBeenden({ bestellungId: 3, jetzt: FRUEH });
	const helenas = { kuerzel: 'H', getraenk: 'espresso' } as const;
	expect(await getippt(bohneId, { ...helenas, uebernehmen: 3 })).toMatchObject({
		ergebnis: 'aktiv',
		stand: { dran: { id: 4 } }
	});
	const { bohneId: andere } = offeneBohne();
	expect(loeschen({ bohneId })).toBe('geloescht');
	expect(await getippt(andere, { uebernehmen: 4 })).toMatchObject({ ergebnis: 'aktiv' });
});

test('auch in ungewöhnlicher Reihenfolge passt der Stand zur Maschine', async () => {
	const { bohneId, packungId } = offeneBohne();
	rezeptAn('G', bohneId, { getraenk: 'flat-white' }).stellen(20);
	const doppelt = await imZeitraffer(Promise.all([tippen(bohneId), tippen(bohneId)]));
	for (const antwort of doppelt) {
		expect(antwort).toMatchObject({ ergebnis: 'aktiv', stand: { dran: { id: 2 } } });
	}
	const nochmal = tippen(bohneId);
	expect(stand(FRUEH).dran?.uebertragung).toBe('aktiv');
	expect(await imZeitraffer(nochmal)).toMatchObject({ ergebnis: 'aktiv' });
	const eigene = (await maschine.profile()).filter(({ notes }) => notes === 'Nordlicht, Version 2');
	expect(eigene).toHaveLength(1);

	expect(stand(FRUEH).dran?.mahlgrad).toEqual({ art: 'eingetragen', wert: 20 });
	const naechste = packungSpeichern({ bohneId, jetzt: FRUEH });
	packungOeffnen({ packungId: naechste, andere: [{ packungId, istLeer: true }], jetzt: FRUEH });
	expect(stand(FRUEH).dran?.mahlgrad).toEqual({ art: 'packung-leer' });

	const giangs = tippen(bohneId, { getraenk: 'latte' });
	await vorspulen(1500);
	const helenas = tippen(bohneId, { kuerzel: 'H', uebernehmen: 3, jetzt: um(1) });
	const [erste, zweite] = await imZeitraffer(Promise.all([giangs, helenas]));
	const dran = { id: 4, name: 'Helena', getraenk: 'flat-white' };
	expect(erste).toMatchObject({ ergebnis: 'abgeloest', stand: { dran } });
	expect(zweite).toMatchObject({
		ergebnis: 'aktiv',
		stand: { dran: { ...dran, uebertragung: 'aktiv' } }
	});
	expect(stand(um(1)).dran).toEqual(zweite.stand.dran);
	expect(await aufDerMaschine()).toMatchObject({ title: 'H Flat White' });
});

test('scheitert das Übertragen, bleibt die Bestellung, und der nächste Tipp gelingt mit ihr', async () => {
	const { bohneId } = offeneBohne();
	const schalten = (schalter: 'nicht-erreichbar' | 'login-ungueltig', an: boolean) =>
		fellow.steuern({ schalter, an });
	const ohneFellow = (ohne: boolean) =>
		vi.stubEnv('FELLOW_HOST', ohne ? undefined : fellow.adresse);
	for (const [grund, stoeren] of [
		['nicht-erreichbar', (an: boolean) => schalten('nicht-erreichbar', an)],
		['login-ungueltig', (an: boolean) => schalten('login-ungueltig', an)],
		['keine-fellow', ohneFellow]
	] as const) {
		stoeren(true);
		const gescheitert = { id: 1, uebertragung: grund };
		expect(await getippt(bohneId), grund).toMatchObject({
			ergebnis: grund,
			stand: { dran: gescheitert }
		});
		stoeren(false);
		expect(stand(FRUEH).dran, grund).toMatchObject(gescheitert);
		expect(await getippt(bohneId), grund).toMatchObject({
			ergebnis: 'aktiv',
			stand: { dran: { id: 1, uebertragung: 'aktiv' } }
		});
	}

	const espresso = rezeptAn('H', bohneId, { getraenk: 'espresso' });
	neueBeste(espresso.stand().beste.id, MUTIG);
	expect(await getippt(bohneId, { kuerzel: 'H', getraenk: 'espresso' })).toMatchObject({
		ergebnis: 'ausserhalb-der-grenzen',
		stand: { dran: { name: 'Helena', uebertragung: 'ausserhalb-der-grenzen' } }
	});

	const { bohneId: geloeschte } = offeneBohne();
	const tipp = tippen(geloeschte, { kuerzel: 'H' });
	await vorspulen(1500);
	expect(loeschen({ bohneId: geloeschte })).toBe('geloescht');
	expect(await imZeitraffer(tipp)).toMatchObject({
		ergebnis: 'keine-offene-packung',
		stand: { dran: null }
	});
	expect(await getippt(geloeschte)).toMatchObject({ ergebnis: 'keine-offene-packung' });
});

test('letztes Getränk und letzte Bohne überspringen „Gab keinen“ und geschlossene Bohnen', async () => {
	vi.stubEnv('FELLOW_HOST', undefined);
	const alte = offeneBohne();
	const { bohneId: neue } = offeneBohne();
	const letzte = () =>
		stand(um(5)).personen.map((person) => [person.letztesGetraenk, person.letzteBohneId]);

	expect(stand(um(5)).offeneBohnen.map(({ id }) => id)).toEqual([neue, alte.bohneId]);
	expect(letzte()).toEqual([
		[null, neue],
		[null, neue]
	]);

	await tippen(neue, { getraenk: 'latte' });
	await tippen(alte.bohneId, { getraenk: 'cappuccino', jetzt: um(1) });
	const { stand: danach } = await tippen(neue, { getraenk: 'espresso', jetzt: um(2) });
	expect(letzte()).toEqual([
		['espresso', neue],
		[null, neue]
	]);
	bestellungBeenden({ bestellungId: danach.dran?.id ?? 0, jetzt: um(3) });
	expect(letzte()[0]).toEqual(['cappuccino', alte.bohneId]);
	packungLeer({ packungId: alte.packungId, jetzt: um(4) });
	expect(letzte()[0]).toEqual(['cappuccino', neue]);
});

test('beim ersten Rezept steht, woher es kommt, bis zum ersten gültigen Shot', async () => {
	vi.stubEnv('FELLOW_HOST', undefined);
	const { bohneId, packungId } = offeneBohne();
	const quelle = async (...eingabe: Parameters<typeof tippen>) => {
		const { dran } = (await tippen(...eingabe)).stand;
		return dran?.startquelle;
	};

	expect(await quelle(bohneId, { kuerzel: 'H' })).toEqual({ art: 'tabelle' });
	const uebernehmen = stand(FRUEH).dran?.id;
	expect(await quelle(bohneId, { uebernehmen })).toEqual({ art: 'andere-person', name: 'Helena' });
	expect(await quelle(bohneId, { getraenk: 'latte' })).toEqual({
		art: 'eigenes-milchgetraenk',
		getraenk: 'flat-white'
	});
	const { bohneId: vonClaude } = offeneBohne();
	startvorschlagAnlegen(vonClaude, 'milch', MUTIG, 'Mehr Süße');
	expect(await quelle(vonClaude)).toEqual({ art: 'startvorschlag' });

	const giang = rezeptAn('G', offeneBohne().bohneId);
	expect(await quelle(giang.stand().beste.bohneId, { getraenk: 'latte' })).toBeNull();

	const { stand: vorher } = await tippen(bohneId, { getraenk: 'latte' });
	expect(vorher.dran?.startquelle).not.toBeNull();
	const [giangs] = vorher.personen;
	const bestellung = giangs?.bestellungen.find(({ zustand }) => zustand === 'aktiv');
	const rezeptversionId = bestellung?.rezeptversionId ?? 0;
	const shot = { ...VON_HAND, bestellungId: null, rezeptversionId, packungId };
	shotEintragen({ ...shot, id: 'erster', zeitpunkt: FRUEH, jetzt: FRUEH });
	expect(await quelle(bohneId, { getraenk: 'latte' })).toBeNull();
});
