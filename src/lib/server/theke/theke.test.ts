import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import { simulierteFellowStarten, type SimulierteFellow } from '../../../simulierte-fellow';
import {
	ansprechen,
	imZeitraffer,
	vorspulen,
	zeitStellen
} from '../../../simulierte-fellow/vorbereitung';
import { loeschen } from '../bohnenkatalog';
import { startvorschlagAnlegen, umbenennen } from '../bohnenkatalog/vorbereitung';
import { datenbank, datenbankStarten } from '../datenbank';
import { umgestelltStarten } from '../datenbank/vorbereitung';
import { rezeptversionUnterschieben } from '../maschine/vorbereitung';
import { mcpBeantworten } from '../mcp';
import { mcpVerbinden } from '../mcp/vorbereitung';
import {
	bestellungBeenden,
	getraenkSchema,
	naechsteVersion,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezeptversionen,
	shot,
	shotAendern,
	shotEintragen,
	ueberblick,
	verlauf
} from '../rezeptbuch';
import {
	MINUTE,
	mitTipps,
	MUTIG,
	nach,
	neueBeste,
	offeneBohne,
	rezeptAn,
	rezeptLesen,
	STUNDE,
	urteil,
	VON_HAND
} from '../rezeptbuch/vorbereitung';
import {
	antippen,
	mahlgradEintragen,
	mahlgradZurueck,
	ohneUebertragen,
	passtSo,
	profilpruefung,
	shotAbbrechen,
	shotBegonnen,
	shotFertig,
	stand,
	type Gesehen,
	type Shotangaben
} from './index';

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
	antippen({ kuerzel: 'G', getraenk: 'milchgetraenk', bohneId, jetzt: FRUEH, ...weiteres });
const getippt = (...eingabe: Parameters<typeof tippen>) => imZeitraffer(tippen(...eingabe));

async function aufDerMaschine() {
	const { activeProfileId } = await maschine.geraet();
	return (await maschine.profile()).find(({ id }) => id === activeProfileId);
}

test('kein Tool von Claude erreicht die Fellow, öffnet oder leert eine Packung oder bringt einen wartenden Vorschlag dran, und nur die eintragenden ändern, was drankommt', async () => {
	const giang = mitTipps({ getraenk: 'milchgetraenk' });
	const { bohneId, packungId } = giang;
	for (let i = 0; i < 3; i++) giang.trinken();
	const andere = giang.versuch(17);
	const shotId = giang.trinken(andere);
	urteil(shotId, 'weiss-nicht-mehr');
	expect((await getippt(bohneId)).ergebnis).toBe('aktiv');
	vi.setSystemTime(FRUEH);
	const { client, fragen } = await mcpVerbinden(mcpBeantworten);
	const lesen = () => ({
		naechste: ['G', 'H'].flatMap((kuerzel) =>
			getraenkSchema.options.map((getraenk) =>
				naechsteVersion({ kuerzel, bohneId, getraenk }, FRUEH)
			)
		),
		bestellungen: datenbank().prepare('SELECT * FROM bestellung').all(),
		fellowProfile: datenbank().prepare('SELECT * FROM fellow_profil').all(),
		geoeffnete: datenbank()
			.prepare(
				`SELECT id, geoeffnet_am, leer_am FROM packung
				WHERE coalesce(geoeffnet_am, leer_am) IS NOT NULL`
			)
			.all(),
		anfragen: fellow.anfragen.length
	});
	const vorher = lesen();
	expect(vorher.naechste[0]).toMatchObject({ grund: 'nochmal', rezeptversion: { id: andere } });
	expect(vorher.fellowProfile).toHaveLength(1);
	expect(vorher.geoeffnete).toHaveLength(1);

	const begruendung = 'Er war noch herb.';
	const vorschlag = {
		bohneId,
		getraenk: 'milchgetraenk',
		begruendung,
		temperatur: 90,
		mahlgrad: 18.5
	};
	const eingaben: Record<string, Record<string, unknown> | Record<string, unknown>[]> = {
		ueberblick: {},
		shotAnsehen: {},
		verlauf: {},
		bohnenSuchen: {},
		geschmack: {},
		rezeptVorschlagen: [vorschlag, { ...vorschlag, entdecker: { erwarteteLaufzeit: 12 } }],
		mitrueckenVorschlagen: { bohneId, striche: -1, begruendung },
		shotEintragen: { shotId, urteil: 'besser', staerke: 1 },
		mahlgradEintragen: { bohneId, getraenk: 'milchgetraenk', mahlgrad: 19 },
		besteVersionWaehlen: { rezeptversionId: giang.alte },
		bohneSpeichern: { bohneId, neuePackung: true, angaben: { roestgrad: 'hell' } },
		startrezeptVorschlagen: { bohneId, espresso: { begruendung } },
		zeugnisEintragen: {
			packungId,
			stelle: { fruchtig: 0.3, kraeftig: 0.7 },
			kaufurteil: 'gern-mal'
		},
		steckbriefSchreiben: { ueberschrift: 'Kakao', saetze: ['Giang mag Kakao.'] }
	};
	const eintragende = ['shotEintragen', 'mahlgradEintragen', 'besteVersionWaehlen'];
	const { tools } = await client.listTools();
	expect(tools.length).toBeGreaterThan(0);
	for (const { name } of tools) {
		const eingabe = eingaben[name];
		if (!eingabe) throw new Error(`Für ${name} fehlt hier eine Beispieleingabe`);
		const { naechste, bestellungen } = lesen();
		for (const eine of [eingabe].flat()) {
			expect(await fragen(name, eine), name).not.toHaveProperty('fehler');
		}
		const { anfragen, fellowProfile, geoeffnete, ...bohnzos } = lesen();
		expect(anfragen, name).toBe(vorher.anfragen);
		expect(fellowProfile, name).toEqual(vorher.fellowProfile);
		expect(geoeffnete, name).toEqual(vorher.geoeffnete);
		if (!eintragende.includes(name)) expect(bohnzos, name).toEqual({ naechste, bestellungen });
		const dran = bohnzos.naechste.map((eine) => eine?.rezeptversion.herkunft);
		expect(dran, name).not.toContain('tipp-claude');
		expect(dran, name).not.toContain('entdecker-claude');
	}
	expect(naechsteVersion(giang.wahl, FRUEH)?.rezeptversion).toMatchObject({
		id: giang.alte,
		mahlgrad: 19
	});
	expect(rezeptversionen(giang.wahl)).toContainEqual(
		expect.objectContaining({ herkunft: 'entdecker-claude', temperatur: 90, istBeste: false })
	);

	const andererGiang = mitTipps({ getraenk: 'milchgetraenk' });
	const wahl = { bohneId: andererGiang.bohneId, getraenk: 'milchgetraenk' };
	const mutiger = { ...vorschlag, ...wahl, mahlgrad: 15, entdecker: { erwarteteLaufzeit: 12 } };
	expect(await fragen('rezeptVorschlagen', mutiger)).toMatchObject({ wartet: null });
	const { rezeptversionId } = andererGiang.entdecker();
	const ablehnen = async (name: string, eingabe: Record<string, unknown>) => {
		const davor = datenbank().serialize().toString('base64');
		expect(await fragen(name, eingabe)).toEqual({ fehler: expect.stringContaining('„Probieren“') });
		expect(datenbank().serialize().toString('base64') === davor, name).toBe(true);
	};
	await ablehnen('mahlgradEintragen', { ...wahl, mahlgrad: 15 });
	await fragen('mitrueckenVorschlagen', { ...wahl, getraenk: undefined, striche: -1, begruendung });
	expect(andererGiang.striche()).toBe(-1);
	await ablehnen('mahlgradEintragen', { ...wahl, mahlgrad: 15 });
	urteil(andererGiang.trinken(rezeptversionId), 'weiss-nicht-mehr');
	await ablehnen('besteVersionWaehlen', { rezeptversionId });
	expect(fellow.anfragen.length).toBe(vorher.anfragen);
});

test('das beste Rezept gilt erst als aktiv, wenn Fellow es bestätigt, und höchstens 30 Minuten', async () => {
	const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	datenbank().close();
	await datenbankStarten(join(ordner, 'bohnzo.sqlite'));
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { getraenk: 'milchgetraenk' });
	giang.stellen(20);
	const { beste } = giang.stand();
	const rezeptversionId = neueBeste(beste.id, { ...beste, dosis: 17, abstand: 1.5 });

	expect(stand(FRUEH).dran).toBeNull();
	const tipp = tippen(bohneId);
	const dran = {
		id: 2,
		kuerzel: 'G',
		name: 'Giang',
		getraenk: 'milchgetraenk',
		bohne: 'Nordlicht',
		bohneId,
		rezeptversionId,
		muehle: expect.objectContaining({ eingemahlen: false }),
		nummer: 3,
		angaben: null,
		schreibenIstOffen: false,
		freiIn: 30 * MINUTE,
		mahlgrad: { art: 'eingetragen', wert: 21.5 },
		dosis: 17,
		ertrag: 30.6,
		temperatur: 92,
		startquelle: null,
		profil: 'G Milchgetraenk',
		aufDerMaschine: { art: 'rezept', profil: 'G Milchgetraenk', rezeptversionId, nummer: 3 }
	};
	expect(stand(FRUEH).dran).toEqual({
		...dran,
		uebertragung: 'uebertraegt',
		aufDerMaschine: { art: 'nichts-sicheres' }
	});
	await vorspulen(2500);
	expect(stand(FRUEH).dran?.uebertragung).toBe('uebertraegt');
	const antwort = await imZeitraffer(tipp);
	expect(antwort).toMatchObject({ ergebnis: 'aktiv', stand: stand(FRUEH) });
	const angaben = expect.objectContaining({ mahlgrad: 21.5 });
	expect(antwort.stand.dran).toEqual({ ...dran, uebertragung: 'aktiv', angaben });
	expect(await aufDerMaschine()).toMatchObject({ title: 'G Milchgetraenk', dose: 17 });

	expect(stand(um(29)).dran).toEqual({
		...dran,
		uebertragung: 'aktiv',
		angaben,
		freiIn: MINUTE
	});
	expect(stand(um(30)).dran).toBeNull();

	vi.resetModules();
	const neueDatenbank = await import('../datenbank');
	await neueDatenbank.datenbankStarten(datenbank().name);
	const neueTheke = await import('./index');
	expect(neueTheke.stand(FRUEH).dran).toEqual({ ...dran, uebertragung: 'ungewiss' });
	neueDatenbank.datenbank().close();
	rmSync(ordner, { recursive: true });
});

async function mitAltenProfilen(): Promise<string[]> {
	const namen = ['flat-white', 'cappuccino', 'latte'];
	const ids: string[] = [];
	for (const title of ['G Flat White', 'G Cappuccino', 'G Latte']) {
		ids.push(await maschine.anlegen({ title }));
	}
	await umgestelltStarten(FRUEH, ({ bohne, rezept, shot, eintragen, vor }) => {
		bohne(1);
		for (const [stelle, getraenk] of namen.entries()) {
			const id = stelle + 1;
			rezept({ id, kuerzel: 'G', getraenk });
			shot(getraenk, id * 10 + 1, 60 - (getraenk === 'cappuccino' ? 10 : id));
			eintragen('fellow_profil', {
				getraenk,
				fellow_id: ids[stelle] ?? null,
				rezeptversion_id: id * 10 + 1,
				angetippt_am: vor(50)
			});
		}
	});
	return ids;
}

test('nach der Umstellung schreibt erst das Antippen auf die Maschine, und zwar in das weiterbenutzte Profil', async () => {
	const [flatWhiteId, eigenesId, latteId] = await mitAltenProfilen();
	await vorspulen(10_000);
	const vorher = await maschine.profile();
	const geschriebene = () => fellow.anfragen.filter(({ methode }) => methode !== 'GET').length;
	const bisher = geschriebene();
	await datenbankStarten(datenbank().name);
	expect(stand(FRUEH).notzettel[0]?.profile).toMatchObject([{ titel: 'G Cappuccino' }]);
	expect(geschriebene()).toBe(bisher);

	expect((await getippt(1)).ergebnis).toBe('aktiv');
	expect(await aufDerMaschine()).toMatchObject({ id: eigenesId, title: 'G Milchgetraenk' });
	const nachher = await maschine.profile();
	expect(nachher.map(({ id }) => id)).toEqual(vorher.map(({ id }) => id));
	const andere = (profile: typeof vorher) => profile.filter(({ id }) => id !== eigenesId);
	expect(andere(nachher)).toEqual(andere(vorher));
	expect(andere(nachher)).toEqual(
		expect.arrayContaining([
			expect.objectContaining({ id: flatWhiteId, title: 'G Flat White' }),
			expect.objectContaining({ id: latteId, title: 'G Latte' })
		])
	);
});

test('bis zum ersten bestätigten Übertragen nennt die App den Titel, der noch am Display steht', async () => {
	await mitAltenProfilen();
	const genannte = () => {
		const { dran, notzettel } = stand(FRUEH);
		const liegt = dran?.aufDerMaschine;
		return {
			dran: dran?.profil,
			liegt: liegt?.art === 'rezept' ? liegt.profil : null,
			notzettel: notzettel[0]?.profile.map(({ titel }) => titel)
		};
	};
	const alte = { dran: 'G Cappuccino', liegt: 'G Cappuccino', notzettel: ['G Cappuccino'] };
	fellow.steuern({ schalter: 'nicht-erreichbar', an: true });
	expect((await getippt(1)).ergebnis).toBe('nicht-erreichbar');
	expect(genannte()).toEqual(alte);
	const { id: bestellungId = 0, rezeptversionId = 0 } = stand(FRUEH).dran ?? {};
	const weiter = ohneUebertragen({ bestellungId, rezeptversionId, jetzt: FRUEH });
	expect(weiter.ergebnis).toBe('weiter');
	expect(genannte()).toEqual(alte);

	fellow.steuern({ schalter: 'nicht-erreichbar', an: false });
	expect((await getippt(1)).ergebnis).toBe('aktiv');
	const neuer = 'G Milchgetraenk';
	expect(genannte()).toEqual({ dran: neuer, liegt: neuer, notzettel: [neuer] });
});

const VORMERKUNGEN: Record<string, (giang: ReturnType<typeof mitTipps>) => number> = {
	'von Hand geändert': (giang) => giang.versuch(17),
	'angenommener Tipp': (giang) => {
		giang.regeln(-1, null);
		const angenommen = giang.probieren();
		if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
		return angenommen.rezeptversionId;
	},
	nochmal: (giang) => {
		const neue = giang.versuch(17);
		urteil(giang.trinken(neue), 'weiss-nicht-mehr');
		return neue;
	}
};

test.each(Object.entries(VORMERKUNGEN))(
	'ein Tipp ohne Version bestellt, was als Nächstes dran ist: %s',
	async (_, vormerken) => {
		const giang = mitTipps();
		const vorgemerkte = vormerken(giang);
		expect(naechsteVersion(giang.wahl, FRUEH)?.rezeptversion.id).toBe(vorgemerkte);
		const { stand: danach } = await getippt(giang.bohneId, { ...giang.wahl, uebernehmen: 2 });
		expect(danach.dran).toMatchObject({ rezeptversionId: vorgemerkte, uebertragung: 'aktiv' });
	}
);

test('ist jemand dran, übernimmt nur, wer genau diese Bestellung nennt', async () => {
	const { bohneId } = offeneBohne();
	const zustaende = () =>
		ueberblick(FRUEH).flatMap(({ bestellungen }) =>
			bestellungen.map(({ kuerzel, getraenk, zustand }) => `${kuerzel} ${getraenk} ${zustand}`)
		);
	await getippt(bohneId, { kuerzel: 'H', getraenk: 'milchgetraenk' });

	const bisher = fellow.anfragen.length;
	const besetzt = await getippt(bohneId);
	expect(besetzt).toMatchObject({
		ergebnis: 'besetzt',
		bestellung: { id: 1, kuerzel: 'H', getraenk: 'milchgetraenk', angetipptAm: FRUEH },
		stand: { dran: { id: 1, name: 'Helena', uebertragung: 'aktiv' } }
	});
	expect(fellow.anfragen).toHaveLength(bisher);

	expect(await getippt(bohneId, { uebernehmen: 1 })).toMatchObject({
		ergebnis: 'aktiv',
		stand: { dran: { id: 2, name: 'Giang' } }
	});
	expect(zustaende()).toEqual(['G milchgetraenk aktiv', 'H milchgetraenk nachtragen']);

	await getippt(bohneId, { getraenk: 'espresso' });
	expect(await getippt(bohneId, { kuerzel: 'H', uebernehmen: 2 })).toMatchObject({
		ergebnis: 'besetzt',
		bestellung: { id: 3, kuerzel: 'G', getraenk: 'espresso' }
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
	rezeptAn('G', bohneId, { getraenk: 'milchgetraenk' }).stellen(20);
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
	expect(stand(FRUEH).dran?.mahlgrad).toEqual({ art: 'packung-leer', wert: 20 });

	const giangs = tippen(bohneId, { getraenk: 'espresso' });
	await vorspulen(1500);
	const helenas = tippen(bohneId, { kuerzel: 'H', uebernehmen: 3, jetzt: um(1) });
	const [erste, zweite] = await imZeitraffer(Promise.all([giangs, helenas]));
	const dran = { id: 4, name: 'Helena', getraenk: 'milchgetraenk' };
	expect(erste).toMatchObject({ ergebnis: 'abgeloest', stand: { dran } });
	expect(zweite).toMatchObject({
		ergebnis: 'aktiv',
		stand: { dran: { ...dran, uebertragung: 'aktiv' } }
	});
	expect(stand(um(1)).dran).toEqual(zweite.stand.dran);
	expect(await aufDerMaschine()).toMatchObject({ title: 'H Milchgetraenk' });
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
	neueBeste(espresso.stand().beste.id, { ...MUTIG, temperatur: 95 });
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

	await tippen(neue, { getraenk: 'espresso' });
	await tippen(alte.bohneId, { getraenk: 'milchgetraenk', jetzt: um(1) });
	const { stand: danach } = await tippen(neue, { getraenk: 'espresso', jetzt: um(2) });
	expect(letzte()).toEqual([
		['espresso', neue],
		[null, neue]
	]);
	bestellungBeenden({ bestellungId: danach.dran?.id ?? 0, jetzt: um(3) });
	expect(letzte()[0]).toEqual(['milchgetraenk', alte.bohneId]);
	packungLeer({ packungId: alte.packungId, jetzt: um(4) });
	expect(letzte()[0]).toEqual(['milchgetraenk', neue]);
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
	expect(await quelle(bohneId, { getraenk: 'espresso' })).toEqual({ art: 'tabelle' });
	const { bohneId: vonClaude } = offeneBohne();
	startvorschlagAnlegen(vonClaude, 'milch', MUTIG, 'Mehr Süße');
	expect(await quelle(vonClaude)).toEqual({ art: 'startvorschlag' });

	const giang = rezeptAn('G', offeneBohne().bohneId);
	expect(await quelle(giang.stand().beste.bohneId)).toBeNull();

	const { stand: vorher } = await tippen(bohneId, { getraenk: 'espresso' });
	expect(vorher.dran?.startquelle).not.toBeNull();
	const [giangs] = vorher.personen;
	const bestellung = giangs?.bestellungen.find(({ zustand }) => zustand === 'aktiv');
	const rezeptversionId = bestellung?.rezeptversionId ?? 0;
	const shot = { ...VON_HAND, bestellungId: null, rezeptversionId, packungId };
	shotEintragen({ ...shot, id: 'erster', zeitpunkt: FRUEH, jetzt: FRUEH });
	expect(await quelle(bohneId, { getraenk: 'espresso' })).toBeNull();
});

const sekunden = (vergangen: number) => new Date(FRUEH.getTime() + vergangen * 1000);
const KURVE: [number, number][] = [
	[0, 0],
	[10_000, 3],
	[37_900, 324]
];
const MESSUNG = {
	ertrag: 32.4,
	laufzeit: 27.9,
	werteVon: 'waage' as const,
	kurve: KURVE,
	tropfenVor: 32_000
};

function beginnen(shotId: string, jetzt = sekunden(62), tropfenVor = 2000) {
	return shotBegonnen({ shotId, tropfenVor, jetzt });
}

function angabenVerlangen(antwort: ReturnType<typeof beginnen>) {
	if (antwort.ergebnis !== 'laeuft') throw new Error(`Es kam ${antwort.ergebnis}`);
	return antwort.angaben;
}

function fertigwerden(
	shotId: string,
	angaben: Shotangaben,
	jetzt = sekunden(92),
	theke = { shotFertig }
) {
	const { bestellungId, rezeptversionId, packungId, mahlgrad, dosis } = angaben;
	const shot = { bestellungId, rezeptversionId, packungId, mahlgrad, dosis };
	return theke.shotFertig({ ...shot, ...MESSUNG, shotId, jetzt });
}

async function neuGestartet() {
	const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	const kopie = join(ordner, 'bohnzo.sqlite');
	datenbank().prepare('VACUUM INTO ?').run(kopie);
	vi.resetModules();
	const neueDatenbank = await import('../datenbank');
	await neueDatenbank.datenbankStarten(kopie);
	const beenden = () => {
		neueDatenbank.datenbank().close();
		rmSync(ordner, { recursive: true });
	};
	return { theke: await import('./index'), beenden };
}

async function bestelltesMilchgetraenk() {
	const { bohneId } = offeneBohne();
	rezeptAn('G', bohneId, { getraenk: 'milchgetraenk' }).stellen(20);
	await getippt(bohneId);
	const eigenes = await aufDerMaschine();
	return { bohneId, eigenesId: eigenes?.id ?? '' };
}

test('ein Shot zur aktiven Bestellung zählt genau einmal, mit den Angaben vom Beginn', async () => {
	const { bohneId, packungId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { getraenk: 'milchgetraenk' });
	giang.stellen(20);
	giang.shot(28, { ertrag: 36.2, kurve: KURVE });
	const { beste } = giang.stand();
	await getippt(bohneId);
	expect(stand(sekunden(61)).shot).toBeNull();

	const angaben = angabenVerlangen(beginnen('einmal'));
	expect(angaben).toEqual({
		bestellungId: 2,
		person: { kuerzel: 'G', name: 'Giang', figur: null },
		getraenk: 'milchgetraenk',
		rezeptversionId: beste.id,
		packungId,
		mahlgrad: 20,
		dosis: 18,
		ertrag: 32.4,
		druckverlauf: beste.druckverlauf,
		vergleich: { kurve: KURVE, ertrag: 36.2 }
	});
	expect(stand(sekunden(72))).toMatchObject({ dran: { id: 2 }, shot: { giltNoch: 110_000 } });
	expect(beginnen('einmal', sekunden(92))).toEqual({ ergebnis: 'laeuft', angaben });

	const antworten = await imZeitraffer(
		Promise.all([fertigwerden('einmal', angaben), fertigwerden('einmal', angaben)])
	);
	expect(antworten.map(({ ergebnis }) => ergebnis)).toEqual(['gespeichert', 'schon-da']);
	expect(antworten[0].stand).toMatchObject({ dran: null, shot: null });
	expect(verlauf()).toHaveLength(2);
	expect(shot('einmal')).toMatchObject({
		bestellungId: 2,
		rezeptversionId: beste.id,
		packungId,
		zeitpunkt: sekunden(60),
		mahlgrad: 20,
		dosis: 18,
		ertrag: 32.4,
		laufzeit: 27.9,
		sekundenDisplay: null,
		werteVon: 'waage',
		quelle: 'app',
		kurve: KURVE
	});
});

test('solange ein Shot läuft, bestellt und überträgt niemand, höchstens 2 Minuten ohne Meldung', async () => {
	const { bohneId } = offeneBohne();
	const gesperrt = async (jetzt: Date) => {
		const bisher = fellow.anfragen.length;
		const bestellungen = JSON.stringify(ueberblick(jetzt));
		for (const kuerzel of ['G', 'H']) {
			const antwort = await getippt(bohneId, { kuerzel, getraenk: 'espresso', jetzt });
			expect(antwort.ergebnis).toBe('shot-laeuft');
		}
		expect(fellow.anfragen).toHaveLength(bisher);
		expect(JSON.stringify(ueberblick(jetzt))).toBe(bestellungen);
	};
	const ohneBestellung = { ergebnis: 'ohne-bestellung' };

	expect(beginnen('ohne-tipp')).toEqual(ohneBestellung);
	await gesperrt(sekunden(62 + 119));
	expect(stand(sekunden(62 + 120)).shot).toBeNull();
	expect(beginnen('ohne-tipp', sekunden(200))).toEqual(ohneBestellung);
	await gesperrt(sekunden(200 + 119));
	expect(shotAbbrechen({ shotId: 'ohne-tipp', jetzt: sekunden(210) }).shot).toBeNull();
	expect(beginnen('ohne-tipp', sekunden(211))).toEqual({ ergebnis: 'beendet' });
	expect(stand(sekunden(211)).shot).toBeNull();

	const tipp = tippen(bohneId, { jetzt: sekunden(220) });
	expect(beginnen('im-uebertragen', sekunden(223))).toEqual(ohneBestellung);
	expect(await imZeitraffer(tipp)).toMatchObject({ ergebnis: 'shot-laeuft' });
	await gesperrt(sekunden(224));
	expect(beginnen('nachher-getippt', sekunden(225), 6000)).toEqual(ohneBestellung);
	expect(beginnen('im-uebertragen', sekunden(226))).toEqual({ ergebnis: 'beendet' });
	shotAbbrechen({ shotId: 'nachher-getippt', jetzt: sekunden(226) });

	fellow.steuern({ schalter: 'nicht-erreichbar', an: true });
	await getippt(bohneId, { getraenk: 'espresso', jetzt: sekunden(230) });
	fellow.steuern({ schalter: 'nicht-erreichbar', an: false });
	expect(beginnen('gescheitert', sekunden(250))).toEqual(ohneBestellung);
	await gesperrt(sekunden(251));
	shotAbbrechen({ shotId: 'gescheitert', jetzt: sekunden(252) });

	expect(await getippt(bohneId, { jetzt: sekunden(260) })).toMatchObject({ ergebnis: 'aktiv' });
	const { theke: neue, beenden } = await neuGestartet();
	const nachNeustart = { shotId: 'nach-neustart', tropfenVor: 2000, jetzt: sekunden(290) };
	expect(neue.shotBegonnen(nachNeustart)).toEqual(ohneBestellung);
	expect(neue.stand(sekunden(290)).shot).toEqual({ giltNoch: 120_000 });
	expect(
		await neue.antippen({ kuerzel: 'G', getraenk: 'espresso', bohneId, jetzt: sekunden(291) })
	).toMatchObject({ ergebnis: 'shot-laeuft' });
	beenden();
});

test('steht ein fremdes Profil auf der Maschine, zählt der Shot erst nach einer zweiten Frage nicht', async () => {
	const { bohneId, eigenesId } = await bestelltesMilchgetraenk();
	const andere = await getippt(bohneId, { getraenk: 'espresso', jetzt: sekunden(10) });
	expect(andere).toMatchObject({ ergebnis: 'aktiv' });
	const gelesen = () => fellow.anfragen.filter(({ pfad }) => pfad.endsWith('/profiles')).length;

	fellow.amDisplayWechseln(eigenesId);
	await vorspulen(3500);
	const vorher = gelesen();
	const angaben = angabenVerlangen(beginnen('fremd'));
	const pruefung = profilpruefung({ shotId: 'fremd' });
	await vorspulen(4900);
	expect(gelesen()).toBe(vorher + 1);
	expect(stand(sekunden(67)).dran).toMatchObject({ getraenk: 'espresso' });
	const fremd = {
		ergebnis: 'fremd',
		eigenes: 'G Espresso',
		grund: 'anderes-profil',
		name: 'G Milchgetraenk'
	};
	expect(await imZeitraffer(pruefung)).toEqual(fremd);
	expect(gelesen()).toBe(vorher + 2);
	expect(stand(sekunden(70))).toMatchObject({ dran: null, shot: { giltNoch: 112_000 } });
	const waehrenddessen = await getippt(bohneId, { jetzt: sekunden(70) });
	expect(waehrenddessen).toMatchObject({ ergebnis: 'shot-laeuft' });
	expect(await imZeitraffer(fertigwerden('fremd', angaben))).toMatchObject({
		...fremd,
		stand: { dran: null, shot: null }
	});
	expect(verlauf()).toEqual([]);

	expect(await getippt(bohneId, { jetzt: sekunden(200) })).toMatchObject({ ergebnis: 'aktiv' });
	const profile = await maschine.profile();
	const espressoprofil = profile.find(({ title }) => title === 'G Espresso')?.id ?? '';
	fellow.amDisplayWechseln(espressoprofil);
	await vorspulen(3500);
	const zweite = angabenVerlangen(beginnen('zurueckgewechselt', sekunden(230)));
	fellow.amDisplayWechseln(eigenesId);
	const gespeichert = await imZeitraffer(fertigwerden('zurueckgewechselt', zweite, sekunden(270)));
	expect(gespeichert).toMatchObject({ ergebnis: 'gespeichert' });
});

test('ohne Antwort von Fellow gilt die erste Auskunft, und ein Abbruch lässt die Bestellung stehen', async () => {
	const { bohneId, eigenesId } = await bestelltesMilchgetraenk();
	const stoeren = (an: boolean) => fellow.steuern({ schalter: 'login-ungueltig', an });
	const fremdes = await maschine.anlegen({ title: 'G Milchgetraenk' });
	const anfrageNach = async (shotId: string, jetzt: Date) => {
		const angaben = angabenVerlangen(beginnen(shotId, jetzt));
		const ende = fertigwerden(shotId, angaben, new Date(jetzt.getTime() + 30_000));
		await vorspulen(2000);
		return ende;
	};

	stoeren(true);
	const ungeprueft = await imZeitraffer(anfrageNach('ohne-auskunft', sekunden(62)));
	expect(ungeprueft).toMatchObject({ ergebnis: 'gespeichert', stand: { dran: null } });
	stoeren(false);

	await getippt(bohneId, { jetzt: sekunden(200) });
	fellow.amDisplayWechseln(fremdes);
	await vorspulen(3500);
	beginnen('abgebrochen', sekunden(262));
	const pruefung = profilpruefung({ shotId: 'abgebrochen' });
	const aktive = { dran: { getraenk: 'milchgetraenk', uebertragung: 'aktiv' }, shot: null };
	expect(shotAbbrechen({ shotId: 'abgebrochen', jetzt: sekunden(264) })).toMatchObject(aktive);
	const eigenes = 'G Milchgetraenk';
	const gleichnamiges = { ergebnis: 'fremd', eigenes, grund: 'anderes-profil', name: eigenes };
	expect(await imZeitraffer(pruefung)).toEqual(gleichnamiges);
	expect(stand(sekunden(272))).toMatchObject(aktive);

	const ohneZweite = anfrageNach('eine-auskunft', sekunden(280));
	await vorspulen(2000);
	stoeren(true);
	expect(await imZeitraffer(ohneZweite)).toMatchObject({ ...gleichnamiges, stand: { dran: null } });
	stoeren(false);
	expect(verlauf()).toHaveLength(1);

	await getippt(bohneId, { jetzt: sekunden(400) });
	rezeptAn('G', bohneId, { getraenk: 'milchgetraenk' });
	rezeptversionUnterschieben(eigenesId, rezeptLesen('G', bohneId, 'milchgetraenk').beste.id);
	beginnen('andere-version', sekunden(430));
	expect(await imZeitraffer(profilpruefung({ shotId: 'andere-version' }))).toEqual({
		ergebnis: 'fremd',
		eigenes,
		grund: 'andere-version'
	});
	shotAbbrechen({ shotId: 'andere-version', jetzt: sekunden(440) });
});

test('was während des Shots gelöscht, geleert oder neu gestartet wird, wirft nichts um', async () => {
	const { bohneId } = await bestelltesMilchgetraenk();
	const geloescht = angabenVerlangen(beginnen('geloescht'));
	await imZeitraffer(profilpruefung({ shotId: 'geloescht' }));
	loeschen({ bohneId });
	const verworfen = await imZeitraffer(fertigwerden('geloescht', geloescht));
	expect(verworfen).toMatchObject({ ergebnis: 'verworfen', stand: { dran: null, shot: null } });

	const zweite = await bestelltesMilchgetraenk();
	fellow.amDisplayWechseln('werk-1');
	await vorspulen(3500);
	beginnen('dazwischen-geloescht');
	await vorspulen(2000);
	loeschen({ bohneId: zweite.bohneId });
	expect(await imZeitraffer(profilpruefung({ shotId: 'dazwischen-geloescht' }))).toMatchObject({
		ergebnis: 'fremd'
	});
	shotAbbrechen({ shotId: 'dazwischen-geloescht', jetzt: sekunden(80) });

	const { bohneId: dritte, packungId } = offeneBohne();
	expect(await getippt(dritte)).toMatchObject({ ergebnis: 'aktiv' });
	expect(beginnen('ohne-mahlgrad')).toEqual({ ergebnis: 'ohne-mahlgrad' });
	shotAbbrechen({ shotId: 'ohne-mahlgrad', jetzt: sekunden(80) });
	rezeptAn('G', dritte, { getraenk: 'milchgetraenk' }).stellen(20);
	await getippt(dritte, { jetzt: sekunden(100) });
	packungLeer({ packungId, jetzt: sekunden(110) });
	const nachAblauf = um(31);
	const angaben = angabenVerlangen(beginnen('geleert', um(29)));
	expect(stand(nachAblauf).dran).toBeNull();
	expect(await imZeitraffer(fertigwerden('geleert', angaben, nachAblauf))).toMatchObject({
		ergebnis: 'gespeichert'
	});
	expect(shot('geleert')).toMatchObject({ mahlgrad: 20, bestellungId: angaben.bestellungId });

	await bestelltesMilchgetraenk();
	const vorNeustart = angabenVerlangen(beginnen('vor-neustart'));
	const { theke: neue, beenden } = await neuGestartet();
	const { bestellungId, rezeptversionId, packungId: vierterPackung, mahlgrad, dosis } = vorNeustart;
	expect(
		await neue.shotFertig({
			...MESSUNG,
			bestellungId,
			rezeptversionId,
			packungId: vierterPackung,
			mahlgrad,
			dosis,
			shotId: 'vor-neustart',
			jetzt: sekunden(92)
		})
	).toMatchObject({ ergebnis: 'gespeichert' });
	beenden();
	shotAbbrechen({ shotId: 'vor-neustart', jetzt: sekunden(92) });
});

describe('Mühle', () => {
	let vergangen = 0;
	beforeEach(() => {
		vergangen = 0;
	});
	const jetzt = () => sekunden(vergangen);
	const gleich = () => sekunden(++vergangen);

	const dran = () => {
		const { dran: gelesener } = stand(jetzt());
		if (!gelesener) throw new Error('Gerade ist niemand dran');
		return gelesener;
	};
	const muehle = () => {
		const { muehle: gelesene } = dran();
		if (!gelesene) throw new Error('Die Packung ist nicht mehr offen');
		return gelesene;
	};
	const gesehen = (): Gesehen => {
		const { id: bestellungId, rezeptversionId } = dran();
		const { aenderungId, vorschlagId, eingemahlen } = muehle();
		return { bestellungId, rezeptversionId, aenderungId, vorschlagId, eingemahlen };
	};
	const eintragen = (mahlgrad: number, alte = gesehen()) =>
		mahlgradEintragen({ gesehen: alte, mahlgrad, jetzt: gleich() });
	const bestaetigen = (alte = gesehen()) => passtSo({ gesehen: alte, jetzt: gleich() });
	const zurueckstellen = (alte = gesehen()) => mahlgradZurueck({ gesehen: alte, jetzt: gleich() });
	const dranSein = (kuerzel: string, bohneId: number, weiteres: Partial<Tipp> = {}) => {
		const uebernehmen = stand(jetzt()).dran?.id;
		return getippt(bohneId, { kuerzel, uebernehmen, jetzt: gleich(), ...weiteres });
	};

	function zuZweit() {
		const { bohneId, packungId } = offeneBohne();
		const person = (kuerzel: string, abstand: number) => {
			const rezept = rezeptAn(kuerzel, bohneId, { getraenk: 'milchgetraenk', abstand });
			const trinken = (
				laufzeit: number | null,
				weiteres: Parameters<typeof rezept.shot>[1] = {}
			) => {
				const zeitpunkt = gleich();
				return rezept.shot(laufzeit, { zeitpunkt, jetzt: zeitpunkt, ...weiteres });
			};
			return { ...rezept, trinken };
		};
		const giang = person('G', 0);
		const helena = person('H', 4);
		return {
			bohneId,
			packungId,
			giang,
			helena,
			beide: () => [giang.mahlgrad(), helena.mahlgrad()]
		};
	}

	test('bei einer neuen Bohne steht der Vorschlag samt Grund da, und erst Eingetragenes zeichnet auf', async () => {
		const { bohneId, giang } = zuZweit();
		umbenennen(bohneId, 'Yirgacheffe');
		const { bohneId: mittlere } = offeneBohne();
		const { bohneId: helle } = offeneBohne('hell');
		await dranSein('G', mittlere);
		expect(dran().mahlgrad).toEqual({ art: 'fehlt' });
		expect(muehle()).toMatchObject({ aenderungId: null, ersterVorschlag: null });

		giang.stellen(20);
		await dranSein('G', mittlere);
		expect(muehle().ersterVorschlag).toBeNull();
		giang.passtSo();
		expect(muehle().ersterVorschlag).toEqual({
			mahlgrad: 20,
			bohne: 'Yirgacheffe',
			roestgrad: 'mittel'
		});
		await dranSein('G', helle);
		const ausAndererRoestung = { mahlgrad: 20, bohne: 'Yirgacheffe', roestgrad: null };
		expect(muehle().ersterVorschlag).toEqual(ausAndererRoestung);

		vergangen = 60;
		expect(beginnen('ohne', gleich())).toEqual({ ergebnis: 'ohne-mahlgrad' });
		shotAbbrechen({ shotId: 'ohne', jetzt: gleich() });
		expect(eintragen(20)).toMatchObject({
			ergebnis: 'eingetragen',
			stand: { dran: { mahlgrad: { art: 'eingetragen', wert: 20 } } }
		});
		expect(muehle().ersterVorschlag).toBeNull();
		expect(angabenVerlangen(beginnen('mit', gleich())).mahlgrad).toBe(20);
		shotAbbrechen({ shotId: 'mit', jetzt: gleich() });
	});

	test('wer einen veralteten Bildschirm antippt, ändert nichts, und während eines Shots niemand', async () => {
		vi.stubEnv('FELLOW_HOST', undefined);
		const { bohneId, giang } = zuZweit();
		await dranSein('G', bohneId);
		const lage = () => [
			stand(sekunden(0)).dran,
			...['G', 'H'].map((kuerzel) => {
				const wahl = { kuerzel, bohneId, getraenk: 'milchgetraenk' } as const;
				return [rezeptLesen(kuerzel, bohneId, 'milchgetraenk'), rezeptversionen(wahl)];
			})
		];
		const erwarten = (ergebnis: 'ueberholt' | 'shot-laeuft', alte: Gesehen) => {
			const vorher = lage();
			for (const tippen of [
				() => eintragen(33, alte),
				() => bestaetigen(alte),
				() => zurueckstellen(alte)
			]) {
				expect(tippen().ergebnis).toBe(ergebnis);
				expect(lage()).toEqual(vorher);
			}
		};
		const inzwischen = (handeln: () => { ergebnis: string }, ergebnis: string) => {
			const alte = gesehen();
			expect(handeln().ergebnis).toBe(ergebnis);
			erwarten('ueberholt', alte);
		};

		inzwischen(() => eintragen(20), 'eingetragen');
		inzwischen(() => eintragen(21), 'eingetragen');
		inzwischen(() => zurueckstellen(), 'zurueckgestellt');
		expect(bestaetigen().ergebnis).toBe('ueberholt');
		giang.trinken(null, { mahlgrad: 21, zeitpunkt: sekunden(1) });
		expect(bestaetigen().ergebnis).toBe('ueberholt');
		giang.trinken(null, { zeitpunkt: sekunden(2) });
		inzwischen(() => bestaetigen(), 'beantwortet');
		expect(eintragen(20).ergebnis).toBe('unveraendert');
		inzwischen(() => eintragen(22), 'umbestellt');
		inzwischen(() => zurueckstellen(), 'umbestellt');

		for (const laufzeit of [30, 15, 15]) giang.trinken(laufzeit);
		expect(muehle().vorschlag).not.toBeNull();
		inzwischen(() => bestaetigen(), 'beantwortet');

		const alte = gesehen();
		beginnen('laeuft', gleich());
		erwarten('shot-laeuft', alte);
		shotAbbrechen({ shotId: 'laeuft', jetzt: gleich() });
		await dranSein('H', bohneId);
		erwarten('ueberholt', alte);
		const letzte = gesehen();
		bestellungBeenden({ bestellungId: letzte.bestellungId, jetzt: gleich() });
		erwarten('ueberholt', letzte);
		await dranSein('H', bohneId);
		expect(gesehen()).toEqual({ ...letzte, bestellungId: dran().id });
		erwarten('ueberholt', letzte);
	});

	test('ein Vorschlag steht bei beiden mit eigenen Zahlen, und beide Rezepte rücken gleich weit', async () => {
		vi.stubEnv('FELLOW_HOST', undefined);
		const { bohneId, giang, helena, beide } = zuZweit();
		await dranSein('G', bohneId);
		eintragen(20);
		eintragen(98);
		await dranSein('H', bohneId);
		expect(dran().mahlgrad).toEqual({ art: 'fehlt' });
		expect(muehle()).toMatchObject({ umstellenVon: null, zurueck: null });
		eintragen(24);
		await dranSein('G', bohneId);
		giang.trinken(8);
		const ausGiangsShot = {
			herkunft: 'app',
			begruendung: 'zu-schnell',
			person: 'Giang',
			getraenk: 'milchgetraenk'
		};
		expect(muehle().vorschlag).toEqual({ ...ausGiangsShot, mahlgrad: 19 });
		await dranSein('H', bohneId);
		expect(muehle().vorschlag).toEqual({ ...ausGiangsShot, mahlgrad: 23 });
		expect(beide()).toEqual([20, 24]);

		expect(eintragen(23).ergebnis).toBe('eingetragen');
		expect(beide()).toEqual([19, 23]);
		helena.trinken(30);
		expect(muehle().vorschlag).toMatchObject({ begruendung: 'zu-langsam', person: 'Helena' });
		expect(eintragen(26).ergebnis).toBe('eingetragen');
		expect(beide()).toEqual([22, 26]);
		expect(muehle()).toMatchObject({ vorschlag: null, zurueck: 23 });
		expect(zurueckstellen().ergebnis).toBe('zurueckgestellt');
		expect(beide()).toEqual([19, 23]);

		giang.trinken(8);
		expect(muehle().vorschlag).not.toBeNull();
		expect(bestaetigen()).toMatchObject({
			ergebnis: 'beantwortet',
			stand: { dran: { muehle: { vorschlag: null, eingemahlen: true, passtSo: false } } }
		});
		expect(beide()).toEqual([19, 23]);
	});

	test('ein eigener Mahlgrad gilt nur für dieses Rezept, und der Shot zählt für die neue Rezeptversion', async () => {
		const { bohneId, giang, helena } = zuZweit();
		giang.stellen(20);
		giang.passtSo();
		giang.trinken(30);
		const { beste } = giang.stand();
		await dranSein('G', bohneId);
		const eingetragen = eintragen(22);
		if (eingetragen.ergebnis !== 'umbestellt') throw new Error(`Es kam ${eingetragen.ergebnis}`);
		const { rezeptversionId } = eingetragen;
		expect(rezeptversionId).not.toBe(beste.id);
		const eigene = { rezeptversionId, mahlgrad: { art: 'eingetragen', wert: 22 } };
		expect(eingetragen.stand.dran).toMatchObject({ ...eigene, uebertragung: 'ungewiss' });

		expect(await dranSein('G', bohneId, { rezeptversionId })).toMatchObject({
			ergebnis: 'aktiv',
			stand: { dran: { ...eigene, uebertragung: 'aktiv', muehle: { zurueck: 20 } } }
		});
		expect(await aufDerMaschine()).toMatchObject({ notes: 'Nordlicht, Version 3' });
		vergangen = 60;
		const angaben = angabenVerlangen(beginnen('eigener', gleich()));
		await imZeitraffer(fertigwerden('eigener', angaben));
		expect(shot('eigener')).toMatchObject({ rezeptversionId, mahlgrad: 22 });
		expect([giang.mahlgrad(), helena.mahlgrad()]).toEqual([20, 24]);

		vergangen = 100;
		await dranSein('G', bohneId, { rezeptversionId });
		expect(zurueckstellen()).toMatchObject({
			ergebnis: 'umbestellt',
			rezeptversionId: beste.id,
			stand: { dran: { rezeptversionId: beste.id, mahlgrad: { wert: 20 } } }
		});
	});

	test('„Mühle umstellen“ nennt den Mahlgrad des jüngsten Shots, egal von wem und mit welcher Bohne', async () => {
		vi.stubEnv('FELLOW_HOST', undefined);
		const { giang, helena } = zuZweit();
		giang.stellen(18);
		const { bohneId: andere } = offeneBohne();
		await dranSein('G', andere);
		giang.trinken(30);
		expect(muehle().umstellenVon).toBeNull();
		eintragen(24);
		expect(muehle().umstellenVon).toBe(18);
		helena.trinken(30);
		expect(muehle().umstellenVon).toBe(22);

		const { id: verworfener } = giang.trinken(30, { mahlgrad: 19 });
		shotAendern({ id: verworfener, verunglueckt: true });
		expect(muehle().umstellenVon).toBe(19);
		const { id: keiner } = giang.trinken(30, { mahlgrad: 30 });
		expect(muehle().umstellenVon).toBe(30);
		shotAendern({ id: keiner, keinShot: true });
		expect(muehle().umstellenVon).toBe(19);
		giang.trinken(30, { mahlgrad: 24 });
		expect(muehle().umstellenVon).toBeNull();
	});

	test('rückt ein Mahlgrad mit, steht bis zum nächsten eigenen Shot daneben, von wo und warum', async () => {
		vi.stubEnv('FELLOW_HOST', undefined);
		const { bohneId, giang, helena } = zuZweit();
		giang.stellen(20);
		giang.passtSo();
		helena.trinken(30);
		await dranSein('H', bohneId);
		const eigener = eintragen(22);
		if (eigener.ergebnis !== 'umbestellt') throw new Error(`Es kam ${eigener.ergebnis}`);
		expect(muehle().mitgerueckt).toBeNull();
		helena.trinken(30, { rezeptversionId: eigener.rezeptversionId, mahlgrad: 22 });
		expect(eintragen(23).ergebnis).toBe('umbestellt');
		expect(muehle().mitgerueckt).toBeNull();

		giang.trinken(30);
		giang.trinken(15);
		giang.trinken(15);
		await dranSein('G', bohneId);
		const angetippt = jetzt();
		expect(eintragen(20.5).ergebnis).toBe('eingetragen');
		expect(muehle().mitgerueckt).toEqual({ von: 20, grund: 'groeber' });
		giang.trinken(15, { zeitpunkt: angetippt });
		expect(muehle()).toMatchObject({ vorschlag: { mahlgrad: 18.5 }, mitgerueckt: null });
		eintragen(18.5);
		expect(muehle().mitgerueckt).toEqual({ von: 20.5, grund: 'gealtert' });

		const ihreBeste = { rezeptversionId: helena.stand().beste.id };
		await dranSein('H', bohneId, ihreBeste);
		expect(dran().mahlgrad).toEqual({ art: 'eingetragen', wert: 22.5 });
		expect(muehle().mitgerueckt).toEqual({ von: 24, grund: 'gealtert' });
		expect(eintragen(21).ergebnis).toBe('umbestellt');
		expect(muehle().mitgerueckt).toBeNull();
		zurueckstellen();
		expect(muehle().mitgerueckt).toEqual({ von: 24, grund: 'gealtert' });
		await dranSein('H', bohneId, { getraenk: 'espresso' });
		expect(muehle().mitgerueckt).toBeNull();
		await dranSein('H', bohneId, ihreBeste);
		zurueckstellen();
		expect(muehle().mitgerueckt).toEqual({ von: 24, grund: 'zurueckgestellt' });
		helena.trinken(30);
		expect(muehle().mitgerueckt).toBeNull();

		giang.trinken(15);
		giang.trinken(15);
		eintragen(23);
		expect(muehle().mitgerueckt).toMatchObject({ von: 24.5 });
		zurueckstellen();
		expect(muehle().mitgerueckt).toBeNull();

		const { bohneId: andere, giang: wieder } = zuZweit();
		wieder.stellen(20);
		const { id: eingemahlenMit } = wieder.trinken(15);
		wieder.trinken(8);
		wieder.trinken(8);
		await dranSein('G', andere);
		eintragen(18);
		expect(muehle().mitgerueckt).toEqual({ von: 20, grund: 'gealtert' });
		shotAendern({ id: eingemahlenMit, verunglueckt: true });
		expect(muehle()).toMatchObject({
			eingemahlen: false,
			mitgerueckt: { von: 20, grund: 'beim-einmahlen' }
		});
	});
});
