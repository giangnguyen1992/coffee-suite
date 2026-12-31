import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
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
	packungOeffnen,
	packungSpeichern,
	shot,
	ueberblick,
	verlauf
} from '../rezeptbuch';
import { nach, neueBeste, offeneBohne, rezeptAn } from '../rezeptbuch/vorbereitung';
import {
	antippen,
	gabKeinen,
	mahlgradEintragen,
	mahlgradZurueck,
	nachtragen,
	profilpruefung,
	shotAbbrechen,
	shotBegonnen,
	shotFertig,
	stand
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

const KURVE: [number, number][] = [
	[0, 0],
	[10_000, 3],
	[37_900, 324]
];

const VON_DISPLAY = { ertrag: 36.5, sekundenDisplay: 28 };

function eintippen(
	bestellungId: number,
	shotId: string,
	jetzt: Date,
	werte: Partial<Parameters<typeof nachtragen>[0]> = {}
) {
	return imZeitraffer(nachtragen({ bestellungId, shotId, ...VON_DISPLAY, ...werte, jetzt }));
}

function eingestellteBohne() {
	const { bohneId, packungId } = offeneBohne();
	const giang = rezeptAn('G', bohneId, { getraenk: 'milchgetraenk' });
	giang.stellen(20);
	for (const { bestellungen } of ueberblick(FRUEH)) {
		for (const { id } of bestellungen) bestellungBeenden({ bestellungId: id, jetzt: FRUEH });
	}
	return { bohneId, packungId, giang };
}

async function bestellt(
	bohneId: number,
	jetzt: Date,
	weiteres: Partial<Parameters<typeof antippen>[0]> = {}
) {
	return (await getippt(bohneId, jetzt, weiteres)).stand.dran?.id ?? 0;
}

function getippt(
	bohneId: number,
	jetzt: Date,
	weiteres: Partial<Parameters<typeof antippen>[0]> = {}
) {
	const tipp = { kuerzel: 'G', getraenk: 'milchgetraenk', bohneId, jetzt } as const;
	return imZeitraffer(antippen({ ...tipp, ...weiteres }));
}

function wiegen(shotId: string, jetzt: Date) {
	const antwort = shotBegonnen({ shotId, tropfenVor: 2000, jetzt });
	if (antwort.ergebnis !== 'laeuft') throw new Error(`Es kam ${antwort.ergebnis}`);
	const { bestellungId, rezeptversionId, packungId, mahlgrad, dosis } = antwort.angaben;
	const messung = { ertrag: 32.4, laufzeit: 27.9, werteVon: 'waage', kurve: KURVE } as const;
	return (fertigUm: Date) =>
		imZeitraffer(
			shotFertig({
				...messung,
				shotId,
				bestellungId,
				rezeptversionId,
				packungId,
				mahlgrad,
				dosis,
				tropfenVor: 32e3,
				jetzt: fertigUm
			})
		);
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

const gefragtWirdNach = (jetzt: Date) =>
	stand(jetzt).personen.flatMap(({ nachzutragende }) =>
		nachzutragende.map(({ bestellungId }) => bestellungId)
	);

test('ohne Waage zählt, was jemand eintippt, für die aktive Bestellung, auch ohne Werte', async () => {
	const { bohneId, packungId, giang } = eingestellteBohne();
	const { beste } = giang.stand();
	const rezeptversionId = neueBeste(beste.id, { ...beste, dosis: 17, abstand: 1.5 });
	const ersteId = await bestellt(bohneId, um(100));

	const antwort = await eintippen(ersteId, 'von-hand', um(105));
	expect(antwort).toMatchObject({ ergebnis: 'gespeichert', stand: { dran: null } });
	expect(verlauf()).toHaveLength(1);
	expect(shot('von-hand')).toMatchObject({
		bestellungId: ersteId,
		rezeptversionId,
		packungId,
		zeitpunkt: um(105),
		mahlgrad: 21.5,
		dosis: 17,
		ertrag: 36.5,
		laufzeit: null,
		sekundenDisplay: 28,
		werteVon: 'hand',
		quelle: 'app',
		kurve: null
	});

	const helenas = await getippt(bohneId, um(106), { kuerzel: 'H' });
	expect(helenas).toMatchObject({ ergebnis: 'aktiv', stand: { dran: { name: 'Helena' } } });
	const leer = { ertrag: null, sekundenDisplay: null };
	const ohneWerte = await eintippen(helenas.stand.dran?.id ?? 0, 'leer', um(110), leer);
	expect(ohneWerte.ergebnis).toBe('gespeichert');
	expect(shot('leer')).toMatchObject({ ...leer, laufzeit: null, werteVon: 'hand' });
});

test('30 Minuten nach dem Antippen fragt die App nach dem Kaffee, bis zu 48 Stunden lang', async () => {
	const { bohneId } = eingestellteBohne();
	const abgeloeste = await bestellt(bohneId, um(200));
	const zweite = await bestellt(bohneId, um(201), { getraenk: 'espresso' });

	expect(gefragtWirdNach(um(229.9))).toEqual([]);
	expect(gefragtWirdNach(um(230))).toEqual([abgeloeste]);
	expect(stand(um(230.9)).dran).toMatchObject({ id: zweite });
	expect(stand(um(231))).toMatchObject({
		dran: null,
		personen: [
			{
				kuerzel: 'G',
				nachzutragende: [
					{
						bestellungId: abgeloeste,
						getraenk: 'milchgetraenk',
						bohne: 'Nordlicht',
						angetipptAm: um(200)
					},
					{ bestellungId: zweite, getraenk: 'espresso', bohne: 'Nordlicht', angetipptAm: um(201) }
				]
			},
			{ kuerzel: 'H', nachzutragende: [] }
		]
	});

	const spaet = await eintippen(zweite, 'spaet', um(700));
	expect(spaet.ergebnis).toBe('gespeichert');
	expect(shot('spaet')).toMatchObject({ zeitpunkt: um(201), mahlgrad: 20, nurVerlauf: false });

	const zweiTage = 48 * 60;
	expect(gefragtWirdNach(um(200 + zweiTage))).toEqual([abgeloeste]);
	const danach = um(200.1 + zweiTage);
	expect(gefragtWirdNach(danach)).toEqual([]);
	expect((await eintippen(abgeloeste, 'zu-spaet', danach)).ergebnis).toBe('nicht-offen');
	expect(gabKeinen({ bestellungId: abgeloeste, jetzt: danach }).ergebnis).toBe('nicht-offen');
	expect(verlauf()).toHaveLength(1);
});

test('jede Bestellung wird höchstens einmal beantwortet, in welcher Reihenfolge auch immer', async () => {
	const { bohneId } = eingestellteBohne();
	const doppelt = await bestellt(bohneId, um(300));
	const beide = await imZeitraffer(
		Promise.all([
			nachtragen({ bestellungId: doppelt, shotId: 'doppelt', ...VON_DISPLAY, jetzt: um(301) }),
			nachtragen({ bestellungId: doppelt, shotId: 'doppelt', ...VON_DISPLAY, jetzt: um(301) })
		])
	);
	expect(beide.map(({ ergebnis }) => ergebnis)).toEqual(['gespeichert', 'gespeichert']);
	expect((await eintippen(doppelt, 'andere-id', um(302))).ergebnis).toBe('nicht-offen');
	expect(gabKeinen({ bestellungId: doppelt, jetzt: um(302) }).ergebnis).toBe('nicht-offen');
	expect(verlauf().map(({ id }) => id)).toEqual(['doppelt']);

	const abgesagte = await bestellt(bohneId, um(310));
	const abgesagt = gabKeinen({ bestellungId: abgesagte, jetzt: um(311) });
	expect(abgesagt).toMatchObject({ ergebnis: 'gab-keinen', stand: { dran: null } });
	expect(gabKeinen({ bestellungId: abgesagte, jetzt: um(311) }).ergebnis).toBe('nicht-offen');
	expect((await eintippen(abgesagte, 'abgesagt', um(312))).ergebnis).toBe('nicht-offen');
	expect(shot('abgesagt')).toBeNull();

	const zuerstVonHand = await bestellt(bohneId, um(320));
	const fertigwerden = wiegen('waage-danach', um(321));
	await eintippen(zuerstVonHand, 'waage-danach', um(322));
	const danach = await fertigwerden(um(323));
	expect(danach.ergebnis).toBe('schon-da');
	expect(shot('waage-danach')).toMatchObject({
		...VON_DISPLAY,
		laufzeit: null,
		werteVon: 'hand',
		kurve: KURVE
	});

	const zuerstGewogen = await bestellt(bohneId, um(330));
	await wiegen('waage-davor', um(331))(um(332));
	for (const shotId of ['waage-davor', 'hand-danach']) {
		expect((await eintippen(zuerstGewogen, shotId, um(333))).ergebnis).toBe('nicht-offen');
	}
	expect(shot('waage-davor')).toMatchObject({ ertrag: 32.4, laufzeit: 27.9, werteVon: 'waage' });
	expect(verlauf()).toHaveLength(3);

	const { bohneId: geloeschte } = eingestellteBohne();
	const mitBohneGeloescht = await bestellt(geloeschte, um(340));
	loeschen({ bohneId: geloeschte });
	const ohneBohne = await eintippen(mitBohneGeloescht, 'ohne-bohne', um(341));
	expect(ohneBohne.ergebnis).toBe('nicht-offen');
	const absage = gabKeinen({ bestellungId: mitBohneGeloescht, jetzt: um(341) });
	expect(absage.ergebnis).toBe('nicht-offen');
});

test('wer einen Shot einträgt, den es schon gibt, erfährt dessen Kennung', async () => {
	const { bohneId } = eingestellteBohne();
	const bestellung = await bestellt(bohneId, um(300));
	const fertigwerden = wiegen('gewogen', um(301));
	for (const [shotId, ergebnis] of [
		['von-hand', 'gespeichert'],
		['von-hand', 'gespeichert'],
		['nochmal', 'nicht-offen']
	] as const) {
		const eingetippt = await eintippen(bestellung, shotId, um(304));
		expect(eingetippt).toMatchObject({ ergebnis, shotId: 'von-hand' });
	}
	expect(await fertigwerden(um(305))).toMatchObject({ ergebnis: 'schon-da', shotId: 'von-hand' });

	const abgesagte = await bestellt(bohneId, um(310));
	gabKeinen({ bestellungId: abgesagte, jetzt: um(311) });
	expect(await eintippen(abgesagte, 'abgesagt', um(312))).toMatchObject({
		ergebnis: 'nicht-offen',
		shotId: null
	});
});

test('ein laufender Shot und ein fremdes Profil sperren nur die eigene Bestellung', async () => {
	const { bohneId } = eingestellteBohne();
	const antworten = async (bestellungId: number, jetzt: Date) => [
		(await eintippen(bestellungId, `antwort-${bestellungId}`, jetzt)).ergebnis,
		gabKeinen({ bestellungId, jetzt }).ergebnis
	];
	const wartende = await bestellt(bohneId, um(400));
	const abzusagende = await bestellt(bohneId, um(401), { getraenk: 'espresso' });
	const laufende = await bestellt(bohneId, um(402));

	wiegen('laeuft-lange', um(431.5));
	expect(await antworten(laufende, um(432.5))).toEqual(['shot-laeuft', 'shot-laeuft']);
	expect(gefragtWirdNach(um(432.5))).toEqual([wartende, abzusagende]);
	expect(await antworten(wartende, um(432.5))).toEqual(['gespeichert', 'nicht-offen']);
	expect(gabKeinen({ bestellungId: abzusagende, jetzt: um(432.5) }).ergebnis).toBe('gab-keinen');
	expect(stand(um(432.5)).shot).not.toBeNull();
	const aufgegeben = await eintippen(laufende, 'laeuft-lange', um(432.6));
	expect(aufgegeben).toMatchObject({ ergebnis: 'gespeichert', stand: { shot: null } });

	const fremd = {
		ergebnis: 'fremd',
		eigenes: 'G Milchgetraenk',
		grund: 'anderes-profil',
		name: 'Turbo Shot'
	};
	const fremdesId = await maschine.anlegen({ title: fremd.name });
	const fremdBeginnen = async (shotId: string, minute: number) => {
		const bestellungId = await bestellt(bohneId, um(minute));
		fellow.amDisplayWechseln(fremdesId);
		await vorspulen(3500);
		wiegen(shotId, um(minute + 1));
		return bestellungId;
	};
	const abbrechen = (shotId: string, minute: number) =>
		shotAbbrechen({ shotId, jetzt: um(minute) }).dran?.id;

	const abgebrochene = await fremdBeginnen('fremd-abgebrochen', 440);
	expect(abbrechen('fremd-abgebrochen', 442)).toBe(abgebrochene);
	const umgangen = await eintippen(abgebrochene, 'fremd-umgangen', um(443));
	expect(umgangen).toMatchObject({ ...fremd, stand: { dran: null } });

	const beendete = await fremdBeginnen('fremd-aufgegeben', 450);
	const beendet = await eintippen(beendete, 'fremd-aufgegeben', um(452));
	expect(beendet).toMatchObject({ ...fremd, stand: { dran: null, shot: null } });
	expect(verlauf()).toHaveLength(2);

	const nochmalGetippte = await fremdBeginnen('fremd-vorher', 460);
	expect(abbrechen('fremd-vorher', 462)).toBe(nochmalGetippte);
	expect(await imZeitraffer(profilpruefung({ shotId: 'fremd-vorher' }))).toEqual(fremd);
	expect(await bestellt(bohneId, um(463))).toBe(nochmalGetippte);
	const danach = await eintippen(nochmalGetippte, 'wieder-das-eigene', um(465));
	expect(danach.ergebnis).toBe('gespeichert');
});

test('der Mahlgrad ist der letzte, der eingetragen war, solange die Bestellung dran war', async () => {
	const { bohneId, packungId, giang } = eingestellteBohne();
	const stellen = (mahlgrad: number, minute: number) =>
		expect(giang.stellen(mahlgrad, { jetzt: um(minute) })).toBe('eingetragen');
	const nachgetragen = async (bestellungId: number, minute: number) => {
		await eintippen(bestellungId, `mahlgrad-${bestellungId}`, um(minute));
		return shot(`mahlgrad-${bestellungId}`)?.mahlgrad;
	};

	const abgelaufene = await bestellt(bohneId, um(500));
	stellen(21, 510);
	stellen(22, 531);
	const abgeloeste = await bestellt(bohneId, um(540));
	stellen(23, 541);
	const naechste = await bestellt(bohneId, um(542), { getraenk: 'espresso' });
	stellen(24, 543);
	const geleerte = await bestellt(bohneId, um(550));
	const neue = packungSpeichern({ bohneId, jetzt: um(551) });
	packungOeffnen({
		packungId: neue,
		andere: [{ packungId, istLeer: true }],
		jetzt: um(551)
	});
	stellen(30, 552);

	expect(await nachgetragen(abgelaufene, 600)).toBe(21);
	expect(await nachgetragen(abgeloeste, 600)).toBe(23);
	expect(await nachgetragen(naechste, 600)).toBe(24);

	const { theke: neueTheke, beenden } = await neuGestartet();
	const ohneSpeicher = { bestellungId: geleerte, shotId: 'geleert', ...VON_DISPLAY };
	const gespeichert = await neueTheke.nachtragen({ ...ohneSpeicher, jetzt: um(600) });
	expect(gespeichert.ergebnis).toBe('gespeichert');
	const { shot: neuerShot } = await import('../rezeptbuch');
	expect(neuerShot('geleert')).toMatchObject({ mahlgrad: 24, packungId });
	beenden();

	const ohneMahlgrad = await bestellt(offeneBohne().bohneId, um(610));
	expect(gefragtWirdNach(um(645))).toEqual([geleerte]);
	expect((await eintippen(ohneMahlgrad, 'ohne', um(645))).ergebnis).toBe('nicht-offen');
});

test('nach einem Rezept, das nie sicher auf der Maschine lag, fragt die App nicht', async () => {
	const { bohneId, giang } = eingestellteBohne();
	const stoeren = (an: boolean) => fellow.steuern({ schalter: 'nicht-erreichbar', an });
	stoeren(true);
	const gescheiterte = await bestellt(bohneId, um(700));
	stoeren(false);
	const bestaetigte = await bestellt(bohneId, um(735));
	stoeren(true);
	expect(await getippt(bohneId, um(740))).toMatchObject({
		ergebnis: 'nicht-erreichbar',
		stand: { dran: { id: bestaetigte } }
	});
	stoeren(false);
	expect(gefragtWirdNach(um(766))).toEqual([bestaetigte]);
	expect((await eintippen(gescheiterte, 'nie-da', um(766))).ergebnis).toBe('nicht-offen');

	const { beste } = giang.stand();
	neueBeste(beste.id, { ...beste, abstand: 1 });
	const neueste = await bestellt(bohneId, um(770));
	expect(neueste).not.toBe(bestaetigte);
	expect(gefragtWirdNach(um(801))).toEqual([bestaetigte, neueste]);

	const { theke: neueTheke, beenden } = await neuGestartet();
	const [giangs] = neueTheke.stand(um(801)).personen;
	expect(giangs?.nachzutragende.map(({ bestellungId }) => bestellungId)).toEqual([
		gescheiterte,
		bestaetigte,
		neueste
	]);
	beenden();
	expect((await eintippen(bestaetigte, 'war-da', um(801))).ergebnis).toBe('gespeichert');
});

test('nach einem eigenen Mahlgrad fragt die App erst, wenn er sicher auf der Maschine lag', async () => {
	const { bohneId, giang } = eingestellteBohne();
	giang.passtSo();
	giang.shot(30);
	const bestellung = await bestellt(bohneId, um(800));
	const gesehen = () => {
		const { dran } = stand(um(801));
		if (!dran?.muehle) throw new Error('Gerade ist niemand dran');
		const { aenderungId, vorschlagId, eingemahlen } = dran.muehle;
		const { rezeptversionId } = dran;
		return { bestellungId: bestellung, rezeptversionId, aenderungId, vorschlagId, eingemahlen };
	};

	const eigener = mahlgradEintragen({ gesehen: gesehen(), mahlgrad: 22, jetzt: um(801) });
	if (eigener.ergebnis !== 'umbestellt') throw new Error(`Es kam ${eigener.ergebnis}`);
	expect(eigener.stand.dran?.uebertragung).toBe('ungewiss');
	expect(gefragtWirdNach(um(830))).toEqual([]);

	const { rezeptversionId } = eigener;
	expect(await bestellt(bohneId, um(802), { rezeptversionId })).toBe(bestellung);
	expect(gefragtWirdNach(um(830))).toEqual([bestellung]);

	const zurueck = mahlgradZurueck({ gesehen: gesehen(), jetzt: um(803) });
	expect(zurueck).toMatchObject({
		ergebnis: 'umbestellt',
		stand: { dran: { uebertragung: 'ungewiss' } }
	});
	expect(gefragtWirdNach(um(830))).toEqual([bestellung]);
});

test('ergibt sich ein Mahlgrad über 100, gilt er auch beim Nachtragen als nicht eingetragen', async () => {
	const { bohneId, giang } = eingestellteBohne();
	const { beste } = giang.stand();
	neueBeste(beste.id, { ...beste, abstand: 5 });
	const bestellung = await bestellt(bohneId, um(900));
	const ueberErste = { rezeptversionId: beste.id, jetzt: um(901) };
	expect(giang.stellen(98, ueberErste)).toBe('eingetragen');

	expect(gefragtWirdNach(um(931))).toEqual([]);
	const nachgetragen = await eintippen(bestellung, 'ausserhalb', um(931));
	expect(nachgetragen.ergebnis).toBe('nicht-offen');
});
