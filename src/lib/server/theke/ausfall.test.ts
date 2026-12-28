import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { simulierteFellowStarten, type SimulierteFellow } from '../../../simulierte-fellow';
import { GERAET, imZeitraffer, zeitStellen } from '../../../simulierte-fellow/vorbereitung';
import { loeschen } from '../bohnenkatalog';
import { datenbank, datenbankStarten } from '../datenbank';
import { rezeptversion, shot, verlauf } from '../rezeptbuch';
import { nach, neueBeste, offeneBohne, rezeptAn } from '../rezeptbuch/vorbereitung';
import {
	antippen,
	gabKeinen,
	mahlgradEintragen,
	nachtragen,
	ohneUebertragen,
	shotAbbrechen,
	shotBegonnen,
	shotFertig,
	shotmeldungSchema,
	stand
} from './index';

let fellow: SimulierteFellow;

beforeEach(async () => {
	await datenbankStarten(':memory:');
	zeitStellen();
	const uhr = () => performance.now();
	fellow = await simulierteFellowStarten({ port: 0, tempo: 'gemessen', uhr });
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

function getippt(bohneId: number, minute: number, weiteres: Partial<Tipp> = {}) {
	const tipp = { kuerzel: 'G', getraenk: 'milchgetraenk', bohneId, jetzt: um(minute) } as const;
	return imZeitraffer(antippen({ ...tipp, ...weiteres }));
}

test('der Notzettel nennt je Person, was bestätigt auf der Maschine liegt, und was ein Tipp brächte', async () => {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { getraenk: 'milchgetraenk', abstand: 1.5 });
	const helena = { kuerzel: 'H', name: 'Helena', figur: null, profile: [] };
	expect(stand(um(0)).notzettel).toEqual([{ ...helena, kuerzel: 'G', name: 'Giang' }, helena]);
	const versionFuer = (kuerzel: string, getraenk: string) =>
		stand(um(0)).naechsteVersionen.find(
			(naechste) =>
				naechste.kuerzel === kuerzel &&
				naechste.getraenk === getraenk &&
				naechste.bohneId === bohneId
		)?.nummer;
	expect(stand(um(0)).naechsteVersionen).toHaveLength(4);
	expect(versionFuer('G', 'milchgetraenk')).toBe(2);
	expect(versionFuer('H', 'espresso')).toBe(1);

	await getippt(bohneId, 1);
	const milch = {
		getraenk: 'milchgetraenk',
		titel: 'G Milchgetraenk',
		bohneId,
		bohne: 'Nordlicht',
		nummer: 2,
		dosis: 18
	};
	expect(stand(um(1)).notzettel[0]?.profile).toEqual([{ ...milch, mahlgrad: null }]);
	giang.stellen(20);
	await getippt(bohneId, 2, { getraenk: 'espresso' });
	const espresso = {
		...milch,
		getraenk: 'espresso',
		titel: 'G Espresso',
		nummer: 1,
		mahlgrad: 18.5
	};
	const mitMahlgrad = { ...milch, mahlgrad: 20 };
	expect(stand(um(2)).notzettel).toMatchObject([{ profile: [espresso, mitMahlgrad] }, helena]);

	const { beste } = giang.stand();
	neueBeste(beste.id, { ...beste, dosis: 17, abstand: 2 });
	fellow.steuern({ schalter: 'nicht-erreichbar', an: true });
	expect((await getippt(bohneId, 3)).ergebnis).toBe('nicht-erreichbar');
	expect(stand(um(3)).notzettel[0]?.profile).toEqual([mitMahlgrad, espresso]);
	expect(versionFuer('G', 'milchgetraenk')).toBe(3);
	expect(stand(um(3)).dran).toMatchObject({
		nummer: 3,
		uebertragung: 'nicht-erreichbar',
		schreibenIstOffen: false
	});
	giang.stellen(0);
	expect(stand(um(3)).notzettel[0]?.profile).toMatchObject([
		{ nummer: 2, mahlgrad: null },
		{ nummer: 1, mahlgrad: null }
	]);
});

const KURVE: [number, number][] = [
	[0, 0],
	[10_000, 3],
	[37_900, 324]
];

test('schon der Stand nach dem Antippen enthält, was das Gerät für einen Shot ohne Server braucht', async () => {
	const { bohneId } = offeneBohne();
	expect((await getippt(bohneId, 0)).stand.dran).toMatchObject({
		uebertragung: 'aktiv',
		angaben: null
	});
	const giang = rezeptAn('G', bohneId, { getraenk: 'milchgetraenk', abstand: 1.5 });
	giang.stellen(20);
	giang.shot(28, { kurve: KURVE });

	const { stand: danach } = await getippt(bohneId, 1);
	const begonnen = shotBegonnen({ shotId: 'gemeldet', tropfenVor: 0, jetzt: um(2) });
	if (begonnen.ergebnis !== 'laeuft') throw new Error(`Es kam ${begonnen.ergebnis}`);
	expect(begonnen.angaben).toMatchObject({ mahlgrad: 20, vergleich: { kurve: KURVE } });
	expect(danach.dran?.angaben).toEqual({ ...begonnen.angaben, vergleich: null });
	shotAbbrechen({ shotId: 'gemeldet', jetzt: um(2) });

	fellow.steuern({ schalter: 'nicht-erreichbar', an: true });
	const { dran } = (await getippt(bohneId, 40)).stand;
	expect(dran).toMatchObject({ mahlgrad: { wert: 20 }, angaben: null });
	const { rezeptversionId } = begonnen.angaben;
	const bestellungId = dran?.id ?? 0;
	const weiter = ohneUebertragen({ bestellungId, rezeptversionId, jetzt: um(41) });
	expect(weiter.stand.dran?.angaben).toMatchObject({ bestellungId, rezeptversionId, mahlgrad: 20 });
});

async function bestellt(bohneId: number, minute: number, weiteres?: Partial<Tipp>) {
	const { angaben } = (await getippt(bohneId, minute, weiteres)).stand.dran ?? {};
	if (!angaben) throw new Error('Die Bestellung ist nicht bereit für einen Shot');
	return angaben;
}

function eingestellteBohne() {
	const { bohneId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { getraenk: 'milchgetraenk' });
	giang.stellen(20);
	giang.passtSo();
	return bohneId;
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
	return { theke: await import('./index'), rezeptbuch: await import('../rezeptbuch'), beenden };
}

type Angaben = Awaited<ReturnType<typeof bestellt>>;

function nachreichen(
	{ bestellungId, rezeptversionId, packungId, mahlgrad, dosis }: Angaben,
	{ shotId, tropfen, minute }: { shotId: string; tropfen: number; minute: number },
	an = shotFertig
) {
	return an({
		shotId,
		bestellungId,
		rezeptversionId,
		packungId,
		mahlgrad,
		dosis,
		ertrag: 32.4,
		laufzeit: 27.9,
		werteVon: 'waage',
		kurve: KURVE,
		tropfenVor: (minute - tropfen) * MINUTE,
		jetzt: um(minute)
	});
}

test('ein später Shot wird genau einmal gespeichert, mit dem Zeitpunkt des ersten Tropfens', async () => {
	const bohneId = eingestellteBohne();
	const uebernommen = await bestellt(bohneId, 0);
	const { bestellungId: uebernehmen } = uebernommen;
	const abgelaufen = await bestellt(bohneId, 5, { kuerzel: 'H', uebernehmen });
	const alt = await bestellt(bohneId, 100);
	const zweiTage = 48 * 60;
	const faelle = [
		{ angaben: uebernommen, shotId: 'uebernommen', tropfen: 4, minute: 10 },
		{ angaben: abgelaufen, shotId: 'abgelaufen', tropfen: 6, minute: 50 },
		{ angaben: alt, shotId: 'alt', tropfen: 101, minute: 102 + zweiTage }
	];
	for (const { angaben, ...wann } of faelle) {
		expect((await nachreichen(angaben, wann)).ergebnis).toBe('gespeichert');
		const nochmal = await nachreichen(angaben, { ...wann, minute: wann.minute + 5 });
		expect(nochmal.ergebnis).toBe('schon-da');
		expect(shot(wann.shotId)).toMatchObject({
			zeitpunkt: um(wann.tropfen),
			nurVerlauf: wann.shotId === 'alt',
			kurve: KURVE
		});
	}

	const { theke, rezeptbuch, beenden } = await neuGestartet();
	const letztesMal = { shotId: 'uebernommen', tropfen: 4, minute: 103 + zweiTage };
	const { ergebnis } = await nachreichen(uebernommen, letztesMal, theke.shotFertig);
	expect(ergebnis).toBe('schon-da');
	expect(rezeptbuch.verlauf()).toHaveLength(3);
	beenden();
});

const gefragtWirdNach = (minute: number) =>
	stand(um(minute)).personen.flatMap(({ nachzutragende }) =>
		nachzutragende.map(({ bestellungId }) => bestellungId)
	);

test('lag beim ersten Tropfen schon das Rezept der nächsten Bestellung bereit, zählt der Shot nicht', async () => {
	const bohneId = eingestellteBohne();
	const abloesen = async (
		minute: number,
		{ bestellungId: uebernehmen }: Angaben,
		getraenk: Tipp['getraenk'] = 'espresso'
	) => (await getippt(bohneId, minute, { kuerzel: 'H', getraenk, uebernehmen })).ergebnis;

	const offene = await bestellt(bohneId, 0);
	expect(await abloesen(1, offene)).toBe('aktiv');
	const spaet = { shotId: 'spaet', tropfen: 2, minute: 40 };
	expect((await nachreichen(offene, spaet)).ergebnis).toBe('verworfen');
	expect(shot('spaet')).toBeNull();
	expect(gefragtWirdNach(40)).toContain(offene.bestellungId);

	const beantwortete = await bestellt(bohneId, 50);
	expect(await abloesen(51, beantwortete)).toBe('aktiv');
	const vonHand = { ertrag: 36.5, sekundenDisplay: 28 };
	const { bestellungId } = beantwortete;
	await nachtragen({ bestellungId, shotId: 'von-hand', ...vonHand, jetzt: um(55) });
	const danach = { shotId: 'nach-der-hand', tropfen: 52, minute: 56 };
	expect((await nachreichen(beantwortete, danach)).ergebnis).toBe('verworfen');
	expect(shot('von-hand')).toMatchObject({ ...vonHand, kurve: null });

	const umbestellte = await bestellt(bohneId, 90);
	expect(await abloesen(91, umbestellte)).toBe('aktiv');
	const { id = 0, rezeptversionId = 0, muehle } = stand(um(91)).dran ?? {};
	if (!muehle) throw new Error('Helenas Packung ist nicht mehr offen');
	const gesehen = { ...muehle, bestellungId: id, rezeptversionId };
	const eintrag = mahlgradEintragen({ gesehen, mahlgrad: 22, jetzt: um(92) });
	expect(eintrag).toMatchObject({ ergebnis: 'umbestellt', stand: { dran: { id } } });
	const nachUmbestellen = { shotId: 'nach-umbestellen', tropfen: 93, minute: 95 };
	expect((await nachreichen(umbestellte, nachUmbestellen)).ergebnis).toBe('verworfen');

	const { theke, beenden } = await neuGestartet();
	fellow.steuern({ schalter: 'nicht-erreichbar', an: true });
	const nochmal = { kuerzel: 'H', getraenk: 'espresso', bohneId, jetzt: um(96) } as const;
	expect((await imZeitraffer(theke.antippen(nochmal))).stand.dran).toMatchObject({
		id,
		uebertragung: 'nicht-erreichbar'
	});
	const nachNeustart = { shotId: 'nach-neustart', tropfen: 93, minute: 97 };
	const nachgereicht = nachreichen(umbestellte, nachNeustart, theke.shotFertig);
	expect((await nachgereicht).ergebnis).toBe('verworfen');
	beenden();
	fellow.steuern({ schalter: 'nicht-erreichbar', an: false });

	const gebliebene = await bestellt(bohneId, 130);
	fellow.steuern({ schalter: 'nicht-erreichbar', an: true });
	expect(await abloesen(131, gebliebene, 'milchgetraenk')).toBe('nicht-erreichbar');
	const trotzdem = { shotId: 'trotzdem', tropfen: 132, minute: 133 };
	expect((await nachreichen(gebliebene, trotzdem)).ergebnis).toBe('gespeichert');
	expect(shot('trotzdem')).toMatchObject({ bestellungId: gebliebene.bestellungId });
	fellow.steuern({ schalter: 'nicht-erreichbar', an: false });

	const ohneUmschalten = await bestellt(bohneId, 170);
	fellow.stoeren(({ methode, pfad }) =>
		methode === 'PATCH' && pfad === `${GERAET}/active-profile`
			? { wirkt: false, antwort: { status: 503 } }
			: undefined
	);
	expect(await abloesen(171, ohneUmschalten, 'milchgetraenk')).toBe('nicht-erreichbar');
	fellow.stoeren(() => undefined);
	const nachProfil = { shotId: 'nach-profil', tropfen: 172, minute: 173 };
	expect((await nachreichen(ohneUmschalten, nachProfil)).ergebnis).toBe('verworfen');

	const mitOffenem = await bestellt(bohneId, 210);
	fellow.steuern({ schalter: 'synced-bleibt-false', an: true });
	expect(await abloesen(211, mitOffenem, 'espresso')).toBe('nicht-erreichbar');
	const nachSchreiben = { shotId: 'nach-schreiben', tropfen: 212, minute: 213 };
	expect((await nachreichen(mitOffenem, nachSchreiben)).ergebnis).toBe('verworfen');
});

test('ohne Ablösung gelten Werte von Hand und „Gab keinen“, und nur zu Werten kommt die Kurve', async () => {
	const bohneId = eingestellteBohne();
	const beantwortete = await bestellt(bohneId, 0);
	const vonHand = { ertrag: 36.5, sekundenDisplay: 28 };
	const { bestellungId } = beantwortete;
	await nachtragen({ bestellungId, shotId: 'getippt', ...vonHand, jetzt: um(35) });
	const spaet = await nachreichen(beantwortete, { shotId: 'gewogen', tropfen: 2, minute: 40 });
	expect(spaet.ergebnis).toBe('schon-da');
	expect(shot('gewogen')).toBeNull();
	expect(shot('getippt')).toMatchObject({ ...vonHand, laufzeit: null, kurve: KURVE });

	const abgesagte = await bestellt(bohneId, 50);
	gabKeinen({ bestellungId: abgesagte.bestellungId, jetzt: um(85) });
	const geloeschte = eingestellteBohne();
	const ohneBohne = await bestellt(geloeschte, 100);
	loeschen({ bohneId: geloeschte });
	for (const [angaben, shotId, tropfen] of [
		[abgesagte, 'abgesagt', 52],
		[ohneBohne, 'ohne-bohne', 102]
	] as const) {
		const verworfen = await nachreichen(angaben, { shotId, tropfen, minute: 110 });
		expect(verworfen.ergebnis).toBe('verworfen');
	}
	expect(verlauf().map(({ id }) => id)).toEqual(['getippt']);
	expect(datenbank().prepare('SELECT shot_id FROM kurve').pluck().all()).toEqual(['getippt']);
});

test('ein verworfener Shot nennt den Grund, und ein Wechsel der Rezeptversion ist keiner', async () => {
	const bohneId = eingestellteBohne();
	const spaet = async (angaben: Angaben, shotId: string, tropfen: number) => {
		const ende = await nachreichen(angaben, { shotId, tropfen, minute: 200 });
		return ende.ergebnis === 'verworfen' ? ende.grund : ende.ergebnis;
	};
	const abgesagte = await bestellt(bohneId, 0);
	gabKeinen({ bestellungId: abgesagte.bestellungId, jetzt: um(3) });
	expect(await spaet(abgesagte, 'abgesagt', 2)).toBe('gab-keinen');

	const abgeloeste = await bestellt(bohneId, 10);
	const { bestellungId: uebernehmen } = abgeloeste;
	const abloesende = await bestellt(bohneId, 11, { kuerzel: 'H', uebernehmen });
	expect(await spaet(abgeloeste, 'abgeloest', 12)).toBe('abgeloest');
	gabKeinen({ bestellungId: abgeloeste.bestellungId, jetzt: um(13) });
	expect(await spaet(abgeloeste, 'abgeloest', 12)).toBe('gab-keinen');

	const gewechselte = await bestellt(bohneId, 50);
	const beste = rezeptversion(gewechselte.rezeptversionId);
	if (!beste) throw new Error('Der Bestellung fehlt ihr Rezept');
	const rezeptversionId = neueBeste(beste.id, { ...beste, dosis: 17, abstand: 2 });
	const { bestellungId } = await bestellt(bohneId, 51, { rezeptversionId });
	expect(bestellungId).toBe(gewechselte.bestellungId);

	const andereBohne = offeneBohne();
	for (const [fall, angaben] of Object.entries({
		'unbekannte-bestellung': { ...gewechselte, bestellungId: 999 },
		'anderes-rezept': { ...gewechselte, bestellungId: abloesende.bestellungId },
		'andere-packung': { ...gewechselte, packungId: andereBohne.packungId }
	})) {
		expect(await spaet(angaben, fall, 52), fall).toBe('ohne-bestellung');
	}
	expect(await spaet(gewechselte, 'gewechselt', 52)).toBe('gespeichert');

	const geloeschte = eingestellteBohne();
	const ohneBohne = await bestellt(geloeschte, 100);
	loeschen({ bohneId: geloeschte });
	expect(await spaet(ohneBohne, 'ohne-bohne', 102)).toBe('ohne-bestellung');
	expect(verlauf().map(({ id }) => id)).toEqual(['gewechselt']);
});

test('die Meldung einer älteren Version der Seite wird weiter angenommen', async () => {
	const bohneId = eingestellteBohne();
	const { bestellungId, rezeptversionId, packungId } = await bestellt(bohneId, 0);
	const meldung: unknown = JSON.parse(`{
		"shotId": "0b9c3c3e-6c0e-4f5c-9a51-3f1f0a8d2b77",
		"tropfenVor": 61250,
		"bestellungId": ${bestellungId},
		"rezeptversionId": ${rezeptversionId},
		"packungId": ${packungId},
		"mahlgrad": 20,
		"dosis": 18,
		"ertrag": 32.4,
		"laufzeit": 27.9,
		"werteVon": "waage",
		"kurve": [[0, 0], [10000, 3], [37900, 324]]
	}`);
	const gelesene = shotmeldungSchema.parse(meldung);
	expect((await shotFertig({ ...gelesene, jetzt: um(3) })).ergebnis).toBe('gespeichert');
	expect(shot('0b9c3c3e-6c0e-4f5c-9a51-3f1f0a8d2b77')).toMatchObject({
		bestellungId,
		zeitpunkt: new Date(um(3).getTime() - 61_250),
		ertrag: 32.4,
		laufzeit: 27.9,
		werteVon: 'waage',
		kurve: KURVE
	});
});

test('scheitert das Speichern, ist der Shot trotzdem zu Ende und kommt beim Nachreichen einmal an', async () => {
	const bohneId = eingestellteBohne();
	const angaben = await bestellt(bohneId, 0);
	const shotId = 'gescheitert';
	expect(shotBegonnen({ shotId, tropfenVor: 0, jetzt: um(1) }).ergebnis).toBe('laeuft');
	expect(stand(um(1)).shot).not.toBeNull();
	datenbank().exec(`
		CREATE TEMP TRIGGER shot_scheitert BEFORE INSERT ON shot
		BEGIN SELECT RAISE(ABORT, 'Die Platte ist voll'); END`);
	const fertiger = { shotId, tropfen: 1, minute: 2 };
	await expect(nachreichen(angaben, fertiger)).rejects.toThrow('Die Platte ist voll');
	expect(stand(um(2)).shot).toBeNull();
	expect((await getippt(bohneId, 2)).ergebnis).toBe('aktiv');

	datenbank().exec('DROP TRIGGER shot_scheitert');
	expect((await nachreichen(angaben, { ...fertiger, minute: 3 })).ergebnis).toBe('gespeichert');
	expect((await nachreichen(angaben, { ...fertiger, minute: 4 })).ergebnis).toBe('schon-da');
	expect(verlauf().map(({ id }) => id)).toEqual([shotId]);
});
