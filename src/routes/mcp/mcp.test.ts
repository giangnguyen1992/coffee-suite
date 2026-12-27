import { readFileSync } from 'node:fs';
import { SkillsClient } from '@modelcontextprotocol/client/ext/skills';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { speichern } from '#lib/server/bohnenkatalog/index.ts';
import {
	steckbriefSpeichern,
	zeugnisSpeichern,
	type Kaufurteil,
	type Stelle
} from '#lib/server/geschmack/index.ts';
import { datenbank, datenbankStarten } from '#lib/server/datenbank/index.ts';
import { mcpVerbinden } from '#lib/server/mcp/vorbereitung.ts';
import {
	BEGRUENDUNG_HOECHSTENS,
	duell,
	figurWaehlen,
	getraenkSchema,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	reglerSetzen,
	shot,
	shotAendern,
	type Roestgrad
} from '#lib/server/rezeptbuch/index.ts';
import {
	eingemahlen,
	mitDuellen,
	mitTipps,
	MUTIG,
	neueBeste,
	nichtEingemahlen,
	offeneBohne,
	rezeptAn,
	spaeter,
	STUNDE,
	urteil,
	verunglueckt
} from '#lib/server/rezeptbuch/vorbereitung.ts';
import { freischalten } from '#lib/server/zugang/index.ts';
import { handle } from '../../hooks.server';
import { kurveZuschneiden } from '#lib/shot/kurve.ts';
import type { Messpunkt } from '#lib/waage/erkennung.ts';
import aufnahme from '#lib/waage/kurven/shot-2026-12-24T09-19-27.json';
import { fallback } from './+server';

const PASSWORT = 'Bohnenkaffee';
const SCHLUESSEL = 'q0/7Zr+PpXn2sVY5uTgKJ9d1mWc8LhEoRb3iAfQxNe4=';

beforeEach(async () => {
	vi.stubEnv('HAUSHALTSPASSWORT', PASSWORT);
	vi.stubEnv('COOKIE_SCHLUESSEL', 'ein-erfundener-Schluessel-mit-ueber-32-Zeichen');
	vi.stubEnv('MCP_SCHLUESSEL', SCHLUESSEL);
	await datenbankStarten(':memory:');
	figurWaehlen('G', 'bohne');
});
afterEach(() => {
	datenbank().close();
	vi.unstubAllEnvs();
	vi.useRealTimers();
});

const TOOLS = ['ueberblick', 'shotAnsehen', 'verlauf', 'bohnenSuchen', 'geschmack'] as const;
const SCHREIBENDE = [
	'rezeptVorschlagen',
	'mitrueckenVorschlagen',
	'shotEintragen',
	'mahlgradEintragen',
	'besteVersionWaehlen'
] as const;
const GRENZE = 90 * 24 * STUNDE;
const AUFNAHME = {
	beginn: 13_603,
	nullpunkt: 0.2,
	laufzeit: 11.8,
	ertrag: 35.6,
	punkte: aufnahme.punkte.map(([ms, gramm]): Messpunkt => [Number(ms), Number(gramm)])
};
const MIT_KURVE = {
	laufzeit: AUFNAHME.laufzeit,
	ertrag: AUFNAHME.ertrag,
	kurve: kurveZuschneiden(AUFNAHME.punkte, AUFNAHME.beginn)
};

const verbinden = (mode: 'legacy' | 'auto' = 'auto') =>
	mcpVerbinden(schicken, { schluessel: SCHLUESSEL, mode });

const beurteilen = (kuerzel: string, packungId: number, ueberschrift: string) => {
	const stelle = { fruchtig: 0.3, kraeftig: 0.7 };
	const antwort = { stelle, kaufurteil: 'immer-wieder', quelle: 'app' } as const;
	zeugnisSpeichern({ kuerzel, packungId, ...antwort, jetzt: spaeter() });
	steckbriefSpeichern({ kuerzel, ueberschrift, saetze: ['Kakao.'], jetzt: spaeter() });
};

test.for([
	['2025-11-25', 'legacy'],
	['2026-07-28', 'auto']
] as const)(
	'ein Client mit Protokoll %s fragt die lesenden Tools, ohne Person ist Giang gemeint, und der Skill barista nennt genau alle Tools',
	async ([version, mode]) => {
		const { giang, helena, packungId } = eingemahlen();
		helena.dosieren(18.5);
		const [vonGiang, vonHelena] = [giang.trinken(), helena.trinken()];
		packungLeer({ packungId, jetzt: spaeter() });
		beurteilen('G', packungId, 'Giang mag Kakao.');
		beurteilen('H', packungId, 'Helena mag Kakao.');
		vi.setSystemTime(spaeter());
		const { client, fragen } = await verbinden(mode);
		expect(client.getNegotiatedProtocolVersion()).toBe(version);

		const { tools } = await client.listTools();
		expect(tools.map(({ name }) => name)).toEqual([...TOOLS, ...SCHREIBENDE]);
		for (const { name, annotations } of tools.slice(TOOLS.length)) {
			expect(annotations, name).toEqual({ readOnlyHint: false, destructiveHint: false });
		}
		for (const { name, inputSchema, annotations } of tools.slice(0, TOOLS.length)) {
			expect(annotations, name).toEqual({ readOnlyHint: true });
			expect(inputSchema.properties, name).toMatchObject({
				person: { enum: ['Giang', 'Helena'], default: 'Giang' }
			});
			expect(inputSchema.required ?? [], name).toEqual([]);
		}

		const erwartet = (person: string, id: string, dosis: number) => ({
			ueberblick: { person, letzterShot: { id } },
			shotAnsehen: { person, shot: { id } },
			verlauf: { person, shots: expect.arrayContaining([expect.objectContaining({ id })]) },
			bohnenSuchen: { person, bohnen: [{ rezepte: [{ dosis }] }] },
			geschmack: { person, steckbrief: { ueberschrift: `${person} mag Kakao.` } }
		});
		for (const name of TOOLS) {
			for (const eingabe of [undefined, {}, { person: 'Giang' }]) {
				expect(await fragen(name, eingabe)).toMatchObject(erwartet('Giang', vonGiang, 18)[name]);
			}
			expect(await fragen(name, { person: 'Helena' })).toMatchObject(
				erwartet('Helena', vonHelena, 18.5)[name]
			);
			for (const falsch of [
				{ person: 'Helen' },
				{ person: null },
				{ person: '' },
				{ persn: 'Helena' }
			]) {
				expect(await fragen(name, falsch), JSON.stringify(falsch)).toEqual({
					fehler: expect.not.stringMatching(/Nordlicht|Kakao/)
				});
			}
		}
		expect(await fragen('shotAnsehen', { shotId: vonHelena })).toMatchObject(
			erwartet('Helena', vonHelena, 18.5).shotAnsehen
		);

		const skills = new SkillsClient(client);
		const { skills: liste } = await skills.list();
		expect(liste).toMatchObject([
			{ uri: 'skill://barista/SKILL.md', frontmatter: { name: 'barista' } }
		]);
		const { skill } = await skills.get('skill://barista/SKILL.md');
		expect(skill).toEqual(liste[0]);
		const { bytes } = await skills.read(skill);
		expect(Buffer.from(bytes)).toEqual(readFileSync('src/lib/server/mcp/skills/barista/SKILL.md'));
		const genannte = new Set(toolNamen(new TextDecoder().decode(bytes)));
		expect([...genannte].toSorted()).toEqual([...TOOLS, ...SCHREIBENDE].toSorted());
	}
);

test('ueberblick zeigt offene Bohnen mit bestem Rezept, Tipp und Vorschlag, offene Duelle und den letzten Shot', async () => {
	const giang = mitTipps();
	const { bohneId, helena, alte, erster } = giang;
	giang.regeln(0, -1);
	for (const laufzeit of [30, 60, 60]) helena.trinken(undefined, { laufzeit });
	const zweite = offeneBohne('hell').bohneId;
	rezeptAn('G', zweite, { getraenk: 'espresso' });
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter());

	const vorher = await fragen('ueberblick');
	expect(vorher).toMatchObject({ person: 'Giang', figur: 'Bohne', offeneDuelle: [] });
	expect(vorher.offeneBestellungen).toContainEqual({
		bohneId,
		bohne: 'Nordlicht',
		getraenk: 'latte',
		angetipptAm: '2026-12-24 09:12'
	});
	expect(vorher.offeneBohnen).toHaveLength(2);
	expect(vorher.offeneBohnen.find(({ id }: { id: number }) => id === bohneId)).toEqual({
		id: bohneId,
		name: 'Nordlicht',
		roestgrad: 'mittel',
		roestdatum: null,
		geoeffnetAm: '2026-12-24 09:12',
		eingemahlen: true,
		rezepte: [
			{
				getraenk: 'latte',
				beste: expect.objectContaining({
					id: alte,
					dosis: 18,
					ertrag: 32.4,
					istBeste: true,
					mahlgrad: 20,
					ueblicheLaufzeit: { laufzeit: 30, ertrag: 32.4 }
				}),
				naechste: { grund: 'beste', rezeptversion: expect.objectContaining({ id: alte }) },
				tipp: expect.objectContaining({ art: 'tipp', von: 'regeln', grund: 'sauer' }),
				vorschlag: expect.objectContaining({ von: 20, auf: 22, begruendung: 'zu-langsam' }),
				ersterMahlgrad: null
			}
		]
	});
	expect(vorher.offeneBohnen.find(({ id }: { id: number }) => id === zweite)).toMatchObject({
		roestgrad: 'hell',
		eingemahlen: false,
		rezepte: [
			{
				getraenk: 'espresso',
				beste: { mahlgrad: null },
				vorschlag: null,
				ersterMahlgrad: { mahlgrad: 20, bohneId, bohne: 'Nordlicht' }
			}
		]
	});

	const shotId = giang.trinken(giang.versuch(17));
	vi.setSystemTime(spaeter());
	const nachher = await fragen('ueberblick', { person: 'Giang' });
	expect(nachher.offeneDuelle).toMatchObject([
		{ shotId, bohneId, bohne: 'Nordlicht', getraenk: 'latte' }
	]);
	expect(nachher.letzterShot).toMatchObject({
		id: shotId,
		nummer: 4,
		mahlgrad: 20,
		laufzeit: 30,
		duell: { urteil: null, zustand: 'offen', zaehlt: true, vergleichsShotId: erster }
	});
	expect(
		nachher.offeneBohnen.find(({ id }: { id: number }) => id === bohneId).rezepte
	).toMatchObject([{ tipp: { art: 'duell-offen', shotId } }]);

	neueBeste(helena.besteId(), { ...MUTIG, abstand: 0.3 });
	const [vonHelena] = (await fragen('ueberblick', { person: 'Helena' })).offeneBohnen.flatMap(
		({ rezepte }: { rezepte: object[] }) => rezepte
	);
	expect(vonHelena).toMatchObject({ beste: { dosis: 16.5, mahlgrad: null }, vorschlag: null });
});

test('shotAnsehen zeigt den Shot und seinen Vergleichs-Shot mit Rezeptversion, Duell und Kurve alle 0,5 s', async () => {
	const { giang } = nichtEingemahlen({ getraenk: 'espresso' });
	const beste = giang.besteId();
	const verglichener = giang.trinken(beste, MIT_KURVE);
	reglerSetzen({ shotId: verglichener, staerke: -1, geschmack: 0, jetzt: spaeter() });
	const neue = giang.versuch(17.5);
	const shotId = giang.trinken(neue, { ...MIT_KURVE, mahlgrad: 19.5, sekundenDisplay: 20 });
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter());

	const gelesenes = await fragen('shotAnsehen');
	expect(gelesenes).toMatchObject({
		person: 'Giang',
		shot: {
			id: shotId,
			bohne: 'Nordlicht',
			mahlgrad: 19.5,
			dosis: 18,
			ertrag: 35.6,
			laufzeit: 11.8,
			sekundenDisplay: 20,
			staerke: null,
			geschmack: null,
			werteVon: 'hand',
			quelle: 'claude',
			vonClaude: true,
			duell: { zustand: 'offen', zaehltGrund: 'vergleich-passt', vergleichsShotId: verglichener },
			rezeptversion: { id: neue, dosis: 17.5, verhaeltnis: 2, ertrag: 35, herkunft: 'von-hand' },
			kurveFehlt: null
		},
		vergleichsShot: {
			id: verglichener,
			staerke: { stufe: -1, worte: 'wässrig' },
			geschmack: { stufe: 0, worte: 'passt so' },
			rezeptversion: { id: beste, ertrag: 36, istBeste: true },
			duell: null
		}
	});
	expect(gelesenes.shot.rezeptversion).not.toHaveProperty('mahlgrad');
	for (const { kurve } of [gelesenes.shot, gelesenes.vergleichsShot]) {
		expect(kurve.map(([sekunde]: number[]) => sekunde)).toEqual(
			Array.from({ length: 24 }, (_, stelle) => stelle / 2)
		);
		for (const [sekunde, gramm] of kurve) {
			const um = AUFNAHME.beginn + sekunde * 1000;
			const gewogen = AUFNAHME.punkte.findLast(([ms]) => ms <= um)?.[1] ?? NaN;
			expect(Math.abs(gramm - (gewogen - AUFNAHME.nullpunkt)), `${sekunde} s`).toBeLessThan(0.7);
			expect(gramm).toBe(Number(gramm.toFixed(1)));
		}
	}

	const ohneKurve = giang.trinken(beste);
	expect(await fragen('shotAnsehen', { shotId: ohneKurve })).toMatchObject({
		shot: { id: ohneKurve, kurve: null, kurveFehlt: expect.stringContaining('Aufzeichnung') },
		vergleichsShot: null
	});
	expect(await fragen('shotAnsehen', { shotId: 'gibt-es-nicht' })).toEqual({
		fehler: 'Diesen Shot gibt es nicht.'
	});
	expect(await fragen('shotAnsehen', { person: 'Helena' })).toEqual({
		person: 'Helena',
		shot: null,
		vergleichsShot: null
	});
});

test('verlauf zeigt 90 Tage, mit seit auch Älteres, gefiltert nach Bohne und Getränk, jede Rezeptversion einmal', async () => {
	const erstes = mitTipps({ getraenk: 'espresso' });
	const { giang, erster, bohneId, helena } = eingemahlen();
	helena.trinken();
	const zweiter = giang.trinken();
	const neue = giang.versuch(17);
	const dritter = giang.trinken(neue);
	urteil(dritter, 'besser');
	const { fragen } = await verbinden();
	const verlauf = (eingabe?: object) => fragen('verlauf', { ...eingabe });
	const ids = ({ shots }: { shots: { id: string }[] }) => shots.map(({ id }) => id);
	vi.setSystemTime(spaeter());

	const alles = await verlauf();
	expect(ids(alles)).toEqual([dritter, zweiter, erster, erstes.erster]);
	expect(alles).toMatchObject({ person: 'Giang', aeltere: null, weitere: null });
	expect(alles.shots[0]).toMatchObject({
		bohneId,
		getraenk: 'latte',
		mahlgrad: 20,
		laufzeit: 30,
		duell: { urteil: 'besser', folge: 'neue-beste', zaehlt: true, vergleichsShotId: zweiter }
	});
	expect(alles.shots[1]).not.toHaveProperty('verunglueckt');
	const gezeigte = alles.shots.map((shot: Record<string, unknown>) =>
		alles.rezeptversionen.filter(({ id }: { id: number }) => id === shot.rezeptversionId)
	);
	expect(gezeigte).toMatchObject([
		[{ bohneId, getraenk: 'latte', dosis: 17, istBeste: true }],
		[{ bohneId, getraenk: 'latte', dosis: 18, istBeste: false }],
		[{ bohneId, getraenk: 'latte', dosis: 18 }],
		[{ bohneId: erstes.bohneId, getraenk: 'espresso' }]
	]);
	expect(alles.rezeptversionen).toHaveLength(3);
	expect(ids(await verlauf({ bohneId }))).toEqual([dritter, zweiter, erster]);
	expect(ids(await verlauf({ getraenk: 'espresso' }))).toEqual([erstes.erster]);
	expect(ids(await verlauf({ bohneId, getraenk: 'espresso' }))).toEqual([]);
	expect(await verlauf({ bohneId: 999 })).toEqual({ fehler: 'Diese Bohne gibt es nicht.' });
	expect(await verlauf({ seit: '24.12.2026' })).toEqual({ fehler: expect.any(String) });

	const letzter = shot(dritter)?.zeitpunkt.getTime() ?? NaN;
	vi.setSystemTime(letzter + GRENZE);
	expect(await verlauf()).toMatchObject({
		shots: [{ id: dritter }],
		aeltere: { anzahl: 3, juengster: '2026-12-24' }
	});
	expect((await fragen('ueberblick')).letzterShot).toMatchObject({ id: dritter });
	expect((await fragen('shotAnsehen')).shot).toMatchObject({ id: dritter });
	vi.setSystemTime(letzter + GRENZE + 1);
	expect(await verlauf()).toMatchObject({ shots: [], aeltere: { anzahl: 4 } });
	expect(await verlauf({ bohneId })).toMatchObject({ shots: [], aeltere: { anzahl: 3 } });
	expect((await fragen('ueberblick')).letzterShot).toBeNull();
	expect((await fragen('shotAnsehen')).shot).toBeNull();
	expect((await fragen('shotAnsehen', { shotId: dritter })).shot).toMatchObject({ id: dritter });

	expect(ids(await verlauf({ seit: '2026-12-24' }))).toHaveLength(4);
	const mitternacht = new Date('2026-12-24T23:00:00Z');
	const amTagDanach = giang.shot(30, { zeitpunkt: mitternacht, jetzt: mitternacht }).id;
	expect(ids(await verlauf({ seit: '2026-12-25' }))).toEqual([amTagDanach]);
});

test('bohnenSuchen findet Bohnen über mehrere Wörter, mit Packungen, Rezepten, Link und Startwerten', async () => {
	const gekauft = new Date('2026-12-01T10:00:00Z');
	const eintragen = (angaben: Parameters<typeof speichern>[0]['angaben'], roestdatum?: string) => {
		const eingabe = { angaben, roestdatum, quelle: 'app', jetzt: gekauft } as const;
		const versuch = speichern(eingabe);
		if (versuch.ergebnis !== 'gespeichert') throw new Error(`Es kam ${versuch.ergebnis}`);
		return versuch;
	};
	const { bohneId, packungId = 0 } = eintragen(
		{
			name: 'Polarlicht',
			roestgrad: 'hell',
			roesterei: 'Fjordlabor',
			herkunft: ['ET', 'KE'],
			region: 'Sidamo',
			varietaet: 'Heirloom',
			aufbereitung: 'gewaschen',
			geschmackswoerter: ['Jasmin']
		},
		'2026-11-25'
	);
	const andere = eintragen({ name: 'Kaimauer', roestgrad: 'dunkel', roesterei: 'Fjordlabor' });
	packungOeffnen({ packungId, jetzt: gekauft });
	const giang = mitDuellen('G', bohneId, { getraenk: 'espresso' });
	giang.stellen(21);
	const zweite = packungSpeichern({ bohneId, jetzt: gekauft });
	const { fragen } = await verbinden();
	const suchen = (eingabe?: object) => fragen('bohnenSuchen', { ...eingabe });
	const ids = ({ bohnen }: { bohnen: { id: number }[] }) => bohnen.map(({ id }) => id);

	const gefundenes = await suchen({ suche: '  FJORD äthiopien jasmin' });
	expect(gefundenes).toMatchObject({ person: 'Giang', weitere: null });
	expect(gefundenes.bohnen).toEqual([
		{
			id: bohneId,
			name: 'Polarlicht',
			roestgrad: 'hell',
			roesterei: 'Fjordlabor',
			herkunft: ['Äthiopien', 'Kenia'],
			region: 'Sidamo',
			varietaet: 'Heirloom',
			aufbereitung: 'gewaschen',
			geschmackswoerter: ['Jasmin'],
			zustand: 'offen',
			link: `http://localhost/bohnen/${bohneId}`,
			packungen: [
				{ id: zweite },
				{ id: packungId, roestdatum: '2026-11-25', geoeffnetAm: '2026-12-01 11:00' }
			],
			rezepte: [
				expect.objectContaining({
					getraenk: 'espresso',
					dosis: 18,
					zurBesten: { grund: 'duell' },
					mahlgrad: 21
				})
			]
		}
	]);
	const alle = [bohneId, andere.bohneId];
	expect(ids(await suchen()).toSorted((a, b) => a - b)).toEqual(alle);
	for (const [eingabe, treffer] of [
		[{ suche: 'fjordlabor' }, 2],
		[{ suche: 'sidamo heirloom gewaschen kenia' }, 1],
		[{ suche: 'fjordlabor sidamo kaimauer' }, 0],
		[{ roestgrad: 'dunkel' }, 1],
		[{ suche: 'polarlicht', roestgrad: 'dunkel' }, 0],
		[{ bohneId: andere.bohneId }, 1]
	] as const) {
		expect(ids(await suchen(eingabe)), JSON.stringify(eingabe)).toHaveLength(treffer);
	}
	expect(await suchen({ bohneId: 999 })).toEqual({ fehler: 'Diese Bohne gibt es nicht.' });

	packungLeer({ packungId, jetzt: gekauft });
	const geleerte = (await suchen({ bohneId })).bohnen[0];
	expect(geleerte.packungen[1]).toMatchObject({ leerAm: '2026-12-01 11:00' });
	expect(geleerte.rezepte[0]).not.toHaveProperty('mahlgrad');
	expect((await suchen({ bohneId: 1, person: 'Helena' })).bohnen[0].rezepte).toEqual([]);
	expect((await suchen({ suche: 'gibt es nicht' })).startwerte).toMatchObject({
		hell: {
			milch: { dosis: 18, verhaeltnis: 2, temperatur: 94 },
			espresso: { verhaeltnis: 2.5, temperatur: 94 }
		},
		mittel: { milch: { verhaeltnis: 1.8 }, espresso: { verhaeltnis: 2, temperatur: 92 } },
		dunkel: { milch: { verhaeltnis: 1.5, temperatur: 90 }, espresso: { verhaeltnis: 2 } }
	});
});

test('geschmack zeigt immer den Steckbrief, dazu Zeugniszeilen ähnlicher Bohnen, mit alle jede', async () => {
	const trinken = (roestgrad: Roestgrad, shots: number) => {
		const { bohneId, packungId } = offeneBohne(roestgrad);
		const giang = mitDuellen('G', bohneId);
		giang.stellen(20);
		for (let i = 0; i < shots; i++) giang.trinken();
		return { bohneId, packungId, giang };
	};
	const antworten = (packungId: number, antwort: { stelle?: Stelle; kaufurteil?: Kaufurteil }) =>
		expect(
			zeugnisSpeichern({ kuerzel: 'G', packungId, quelle: 'app', jetzt: spaeter(), ...antwort })
		).toBe('gespeichert');
	const beurteilt = (roestgrad: Roestgrad, antwort: Parameters<typeof antworten>[1]) => {
		const { bohneId, packungId } = trinken(roestgrad, 1);
		packungLeer({ packungId, jetzt: spaeter() });
		antworten(packungId, antwort);
		return bohneId;
	};
	const kaufurteil = 'gern-mal';
	const gleicherRoestgrad = beurteilt('hell', { stelle: { fruchtig: 0.9, kraeftig: 0.1 } });
	const weitWeg = beurteilt('mittel', { stelle: { fruchtig: 0.9, kraeftig: 0.2 }, kaufurteil });
	const nurKaufurteil = beurteilt('mittel', { kaufurteil });

	const nah = trinken('dunkel', 2);
	verunglueckt(nah.giang.trinken());
	const espresso = mitDuellen('G', nah.bohneId, { getraenk: 'espresso' });
	espresso.trinken();
	packungLeer({ packungId: nah.packungId, jetzt: spaeter() });
	antworten(nah.packungId, { stelle: { fruchtig: 0.3, kraeftig: 0.8 }, kaufurteil });
	const steckbrief = { ueberschrift: 'Kakao und Wumms.', saetze: ['Dunkel.', 'Kräftig.'] };
	steckbriefSpeichern({ kuerzel: 'G', ...steckbrief, jetzt: spaeter() });
	const nurStelle = { stelle: { fruchtig: 0.9, kraeftig: 0.1 } };
	for (const antwort of [{ kaufurteil: 'nicht-nochmal' }, nurStelle] as const) {
		const nachgekaufte = packungSpeichern({ bohneId: nah.bohneId, jetzt: spaeter() });
		packungOeffnen({ packungId: nachgekaufte, jetzt: spaeter() });
		nah.giang.trinken();
		packungLeer({ packungId: nachgekaufte, jetzt: spaeter() });
		antworten(nachgekaufte, antwort);
	}

	const offene = trinken('hell', 5);
	antworten(offene.packungId, { stelle: { fruchtig: 0.2, kraeftig: 0.7 }, kaufurteil });
	const { fragen } = await verbinden();
	const geschmack = (eingabe?: object) => fragen('geschmack', { ...eingabe });
	const ids = (gelesenes: { zeugnisse: { bohneId: number }[] }) =>
		gelesenes.zeugnisse.map(({ bohneId }) => bohneId);
	vi.setSystemTime(spaeter().getTime() + 2 * GRENZE);

	const gelesenes = await geschmack();
	expect(gelesenes).toMatchObject({
		person: 'Giang',
		steckbrief: { ...steckbrief, zahlDerBohnen: 2, neuereZeugnisse: 3 },
		verglichenMit: [{ bohneId: offene.bohneId, bohne: 'Nordlicht' }],
		weitere: null
	});
	expect(ids(gelesenes)).toEqual([nah.bohneId, offene.bohneId, gleicherRoestgrad]);
	expect(gelesenes.zeugnisse[0]).toEqual({
		bohneId: nah.bohneId,
		bohne: 'Nordlicht',
		roesterei: null,
		roestgrad: 'dunkel',
		herkunft: [],
		aufbereitung: null,
		geschmackswoerter: [],
		stelle: { fruchtig: 0.3, kraeftig: 0.8, worte: 'eher schokoladig, kräftig' },
		kaufurteil: 'nicht-nochmal',
		shots: 5,
		getraenk: 'latte',
		rezeptversion: { dosis: 18, ertrag: 27, temperatur: 90 }
	});
	expect(gelesenes.zeugnisse[2]).toMatchObject({ kaufurteil: null, stelle: { fruchtig: 0.9 } });

	const alle = [...ids(gelesenes).slice(0, 2), nurKaufurteil, weitWeg, gleicherRoestgrad];
	const vollstaendige = await geschmack({ alle: true });
	expect(ids(vollstaendige)).toEqual(alle);
	expect(vollstaendige.zeugnisse[2]).toMatchObject({ stelle: null, kaufurteil, shots: 1 });
	const verglichen = await geschmack({ bohneId: weitWeg });
	expect(verglichen.steckbrief).toMatchObject(steckbrief);
	expect(ids(verglichen)).toEqual([nurKaufurteil, weitWeg, gleicherRoestgrad]);
	expect(await geschmack({ person: 'Helena' })).toMatchObject({ steckbrief: null, zeugnisse: [] });
	expect(await geschmack({ bohneId: 999 })).toEqual({ fehler: 'Diese Bohne gibt es nicht.' });

	packungLeer({ packungId: offene.packungId, jetzt: spaeter() });
	const zuletzt = await geschmack();
	expect(zuletzt.verglichenMit).toEqual(gelesenes.verglichenMit);
});

test('rezeptVorschlagen legt einen Tipp mit Begründung ab und nennt Werte, Link und worauf er wartet', async () => {
	const giang = mitTipps();
	const { bohneId } = giang;
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter());
	const begruendung = 'Er war noch herb.';
	const eingabe = { bohneId, getraenk: 'latte', begruendung, temperatur: 90, mahlgrad: 18.5 };

	const antwort = await fragen('rezeptVorschlagen', eingabe);
	expect(antwort).toEqual({
		person: 'Giang',
		bohne: { id: bohneId, name: 'Nordlicht' },
		getraenk: 'latte',
		werte: {
			dosis: 18,
			verhaeltnis: 1.8,
			ertrag: 32.4,
			temperatur: 90,
			druckverlauf: giang.stand().beste.druckverlauf,
			mahlgrad: 18.5
		},
		link: `http://localhost/rezepte?person=G&getraenk=latte&bohne=${bohneId}`,
		wartet: null
	});
	const vorgeschlagen = await fragen('mitrueckenVorschlagen', {
		bohneId,
		striche: -1,
		begruendung: 'Die Bohne ist gealtert.'
	});
	expect(vorgeschlagen).toEqual({
		bohne: { id: bohneId, name: 'Nordlicht' },
		betroffene: [
			{ person: 'Giang', getraenk: 'latte', von: 20, auf: 19 },
			{ person: 'Helena', getraenk: 'latte', von: 20, auf: 19 }
		],
		link: 'http://localhost/'
	});
	expect((await fragen('ueberblick')).offeneBohnen[0].rezepte[0]).toMatchObject({
		naechste: { grund: 'beste' },
		tipp: { von: 'claude', begruendung, temperatur: 90, mahlgrad: 18.5 },
		vorschlag: { herkunft: 'claude', begruendung: 'Die Bohne ist gealtert.', von: 20, auf: 19 }
	});

	const frische = nichtEingemahlen().bohneId;
	expect(await fragen('rezeptVorschlagen', { ...eingabe, bohneId: frische })).toMatchObject({
		werte: { mahlgrad: 18.5 },
		wartet: 'nicht-eingemahlen'
	});
	packungLeer({ packungId: giang.packungId, jetzt: spaeter() });
	const ohneMahlgrad = { ...eingabe, mahlgrad: undefined };
	expect(await fragen('rezeptVorschlagen', ohneMahlgrad)).toMatchObject({
		werte: { mahlgrad: null },
		wartet: 'keine-offene-packung'
	});
});

test('shotEintragen korrigiert, urteilt und setzt Regler und Marken, und die Antwort nennt vorher und nachher', async () => {
	const giang = mitTipps();
	giang.regeln(0, -1);
	const { shotId: mitDuell, rezeptversionId } = giang.duellieren('weiss-nicht-mehr', [1, null]);
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter());
	const eintragen = (angaben: object) => fragen('shotEintragen', { shotId: mitDuell, ...angaben });

	expect(await eintragen({ person: 'Helena', ertrag: 33.5, sekundenDisplay: 36 })).toMatchObject({
		person: 'Giang',
		shot: { id: mitDuell, rezeptversionId, ertrag: 33.5 },
		geaendert: {
			ertrag: { vorher: 32.4, nachher: 33.5 },
			sekundenDisplay: { vorher: null, nachher: 36 }
		}
	});
	expect(await eintragen({ urteil: 'besser', geschmack: -1 })).toMatchObject({
		shot: {
			duell: { urteil: 'besser', folge: 'neue-beste' },
			staerke: { stufe: 1 },
			geschmack: { stufe: -1, worte: 'spitz, säuerlich' }
		},
		geaendert: {},
		naechste: { nummer: 4, grund: 'beste' }
	});
	expect(duell(mitDuell, spaeter())).toMatchObject({ urteil: 'besser', quelle: 'claude' });

	for (const marke of ['verunglueckt', 'keinShot'] as const) {
		expect(await eintragen({ [marke]: true })).toMatchObject({
			naechste: { nummer: 4, grund: 'nochmal' }
		});
		expect(shot(mitDuell)).toMatchObject({ [marke]: true });
		if (marke === 'keinShot') {
			expect(await eintragen({ ertrag: 30 })).toEqual({ fehler: 'Diesen Shot gibt es nicht.' });
		}
		await eintragen({ [marke]: false });
		expect(shot(mitDuell)).toMatchObject({ [marke]: false, ertrag: 33.5 });
	}
});

test('Werte außerhalb der Grenzen lehnen die Tools mit dem erlaubten Bereich ab und speichern nichts', async () => {
	const giang = mitTipps();
	giang.vonClaude({ temperatur: 91 });
	const { bohneId } = giang;
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter());
	const jeZeile = () => datenbank().serialize().toString('base64');
	const vorher = jeZeile();
	const rezept = { bohneId, getraenk: 'latte', begruendung: 'Kühler' };
	const druckverlauf = { vorbruehen: null, stufen: [{ druck: 0, dauer: 20 }], abfall: null };
	const mitruecken = { bohneId, begruendung: 'Gealtert' };
	const wahl = { bohneId, getraenk: 'latte' };
	const { erster: shotId } = giang;

	for (const [tool, eingabe, teile] of [
		['rezeptVorschlagen', { ...rezept, temperatur: 95 }, ['temperatur', '50 bis 94']],
		['rezeptVorschlagen', { ...rezept, mahlgrad: 17.3 }, ['mahlgrad', '0 bis 100', 'halben']],
		['rezeptVorschlagen', { ...rezept, mahlgrad: 100.5 }, ['0 bis 100']],
		[
			'rezeptVorschlagen',
			{ ...rezept, dosis: 31, verhaeltnis: 6, mahlgrad: -1 },
			['dosis', '6 bis 30', 'verhaeltnis', '1 bis 5', 'mahlgrad', '0 bis 100']
		],
		['rezeptVorschlagen', { ...rezept, druckverlauf }, ['stufen.1.druck', '1 bis 9']],
		['mitrueckenVorschlagen', { ...mitruecken, striche: -20.5 }, ['striche', '-20 bis 80']],
		['mitrueckenVorschlagen', { ...mitruecken, striche: 81 }, ['-20 bis 80', 'halben']],
		['mitrueckenVorschlagen', { ...mitruecken, striche: 0.3 }, ['-20 bis 80', 'halben']],
		['mitrueckenVorschlagen', { ...mitruecken, striche: 0 }, ['-20 bis 80', 'nicht 0']],
		['rezeptVorschlagen', rezept, ['besten']],
		['rezeptVorschlagen', { ...rezept, getraenk: 'espresso', dosis: 17 }, ['Antippen']],
		['rezeptVorschlagen', { ...rezept, bohneId: 999, dosis: 17 }, ['Diese Bohne gibt es nicht.']],
		['mitrueckenVorschlagen', { ...mitruecken, bohneId: 999, striche: 1 }, ['Diese Bohne']],
		['mahlgradEintragen', { ...wahl, mahlgrad: 17.3 }, ['mahlgrad', '0 bis 100', 'halben']],
		['mahlgradEintragen', { ...wahl, mahlgrad: 100.5 }, ['0 bis 100']],
		['shotEintragen', { shotId, mahlgrad: 17.3 }, ['mahlgrad', '0 bis 100', 'halben']],
		['shotEintragen', { shotId, ertrag: 0, laufzeit: 301 }, ['0,1 bis 200', '0,1 bis 300']],
		['shotEintragen', { nachtrag: wahl, ertrag: 36.05 }, ['ertrag', 'Schritten von 0,1']],
		['shotEintragen', { shotId, geschmack: 3 }, ['geschmack', '2']],
		['shotEintragen', { shotId, nachtrag: wahl, ertrag: 36 }, ['genau eins']],
		['shotEintragen', { shotId }, ['mindestens eine']],
		['shotEintragen', { nachtrag: { ...wahl, zeitpunkt: '2026-02-30 08:00' } }, ['gab es nicht']],
		['shotEintragen', { nachtrag: { ...wahl, zeitpunkt: '2026-03-29 02:30' } }, ['gab es nicht']]
	] as const) {
		const { fehler } = await fragen(tool, eingabe);
		for (const teil of teile) expect(fehler, JSON.stringify(eingabe)).toContain(teil);
	}
	expect(jeZeile()).toBe(vorher);
	expect(giang.tipp()).toMatchObject({ von: 'claude', temperatur: 91 });
});

test('die Beschreibungen der schreibenden Tools nennen die Regeln für den Barista', async () => {
	const { client } = await verbinden();
	const { tools } = await client.listTools();
	const beschreibung = (gesuchtes: (typeof SCHREIBENDE)[number]) =>
		tools.find(({ name }) => name === gesuchtes)?.description;
	for (const regel of ['Ja im Chat', '19 g', '„Probieren“', 'nur für dieses Rezept']) {
		expect(beschreibung('rezeptVorschlagen')).toContain(regel);
	}
	for (const regel of ['Ja im Chat', 'Laufzeit', 'nie wegen des Geschmacks', 'wen es betrifft']) {
		expect(beschreibung('mitrueckenVorschlagen')).toContain(regel);
	}
	const NACH_EINEM_JA = /eigene Idee.*erst nach einem Ja/;
	const VON_HELENA = /was Helena .* gehört es zu Helena/;
	for (const [tool, regeln] of Object.entries({
		shotEintragen: [
			/klare Ansage trägst du sofort ein/,
			NACH_EINEM_JA,
			/nur ein, was ausdrücklich gesagt wurde/,
			/nie aus Kurve oder Zeit/,
			/Nachfragen darfst du/,
			/den alten und den neuen Wert/,
			VON_HELENA
		],
		mahlgradEintragen: [/Nur, wenn jemand sagt, dass er ihn eingestellt hat/, VON_HELENA],
		besteVersionWaehlen: [/Nur auf Ansage/, NACH_EINEM_JA, VON_HELENA]
	})) {
		for (const regel of regeln) {
			expect(tools.find(({ name }) => name === tool)?.description, tool).toMatch(regel);
		}
	}
});

test('eine Begründung hat höchstens 300 Zeichen, und so bleibt ueberblick unter 40.000', async () => {
	const { fragen } = await verbinden();
	const volle = '"'.repeat(BEGRUENDUNG_HOECHSTENS);
	const bohnen = [offeneBohne().bohneId, offeneBohne('hell').bohneId];
	for (const bohneId of bohnen) {
		for (const getraenk of getraenkSchema.options) {
			const giang = mitDuellen('G', bohneId, { getraenk });
			giang.stellen(20);
			if (!giang.packung().eingemahlen) giang.passtSo();
			giang.trinken();
			vi.setSystemTime(spaeter());
			const eingabe = { bohneId, getraenk, dosis: 17, begruendung: ` ${volle} ` };
			const zuLang = { ...eingabe, begruendung: `${volle}"` };
			expect(await fragen('rezeptVorschlagen', zuLang)).toEqual({
				fehler: expect.stringContaining('300 Zeichen')
			});
			expect(await fragen('rezeptVorschlagen', eingabe)).toMatchObject({ wartet: null });
		}
		const mitruecken = { bohneId, striche: -1, begruendung: volle };
		expect(
			await fragen('mitrueckenVorschlagen', { ...mitruecken, begruendung: `${volle}"` })
		).toEqual({ fehler: expect.stringContaining('300 Zeichen') });
		expect(await fragen('mitrueckenVorschlagen', mitruecken)).not.toHaveProperty('fehler');
	}
	const gelesenes = await fragen('ueberblick');
	const rezepte = gelesenes.offeneBohnen.flatMap(
		(bohne: { rezepte: { tipp: object; vorschlag: object }[] }) => bohne.rezepte
	);
	expect(rezepte).toHaveLength(8);
	for (const { tipp, vorschlag } of rezepte) {
		expect([tipp, vorschlag]).toMatchObject([{ begruendung: volle }, { begruendung: volle }]);
	}
	expect(JSON.stringify(gelesenes).length).toBeLessThan(40_000);
});

test('nur shotAnsehen enthält eine Kurve, und kein Aufruf schreibt', async () => {
	const { giang, bohneId, packungId } = nichtEingemahlen();
	const beste = giang.besteId();
	for (let i = 0; i < 4; i++) giang.trinken(beste, MIT_KURVE);
	giang.trinken(giang.versuch(17), MIT_KURVE);
	beurteilen('G', packungId, 'Giang mag Kakao.');
	vi.setSystemTime(spaeter());
	const { client, fragen } = await verbinden();
	datenbank().pragma('query_only = ON');
	expect(() => figurWaehlen('H', 'tropfen')).toThrow('readonly');

	for (const [name, eingabe] of [
		['ueberblick', {}],
		['verlauf', {}],
		['verlauf', { seit: '2020-01-01', bohneId, getraenk: 'latte' }],
		['bohnenSuchen', { suche: 'nordlicht' }],
		['geschmack', { bohneId }],
		['geschmack', { alle: true }]
	] as const) {
		const { content, isError } = await client.callTool({ name, arguments: eingabe });
		expect(isError, name).toBeFalsy();
		expect(JSON.stringify(content), name).not.toMatch(/kurve|\[\[/i);
	}
	expect(await fragen('shotAnsehen')).toMatchObject({
		shot: { kurve: expect.arrayContaining([[11.5, expect.any(Number)]]) },
		vergleichsShot: { kurve: expect.arrayContaining([[11.5, expect.any(Number)]]) }
	});
	datenbank().pragma('query_only = OFF');
});

test('nach „kein Shot“ fehlt der Shot in jeder Antwort und jeder Zahl, sein Duell steht ohne ihn da', async () => {
	const { giang, bohneId, packungId } = eingemahlen();
	for (let i = 0; i < 4; i++) giang.trinken();
	const verglichener = giang.trinken();
	const mitDuell = giang.trinken(giang.versuch(17));
	urteil(mitDuell, 'gleich');
	beurteilen('G', packungId, 'Giang mag Kakao.');
	vi.setSystemTime(spaeter());
	const { fragen } = await verbinden();
	const alles = async () => ({
		ueberblick: await fragen('ueberblick'),
		shotAnsehen: await fragen('shotAnsehen'),
		verlauf: await fragen('verlauf', { bohneId }),
		danach: await fragen('verlauf', { seit: '2027-01-01' }),
		bohnenSuchen: await fragen('bohnenSuchen'),
		geschmack: await fragen('geschmack')
	});
	const zahlen = ({ verlauf, danach, geschmack }: Awaited<ReturnType<typeof alles>>) => [
		verlauf.shots.length,
		danach.aeltere.anzahl,
		geschmack.zeugnisse[0].shots
	];
	const vorher = await alles();
	expect(vorher.shotAnsehen.vergleichsShot).toMatchObject({ id: verglichener });
	expect(zahlen(vorher)).toEqual([7, 7, 7]);

	shotAendern({ id: verglichener, keinShot: true, jetzt: spaeter() });
	const nachher = await alles();
	expect(JSON.stringify(nachher)).not.toContain(verglichener);
	expect(zahlen(nachher)).toEqual([6, 6, 6]);
	const ohneIhn = { urteil: 'gleich', folge: 'beste-bleibt', zustand: 'aenderbar' };
	expect(nachher.shotAnsehen).toMatchObject({
		shot: { id: mitDuell, duell: { ...ohneIhn, vergleichsShotId: null } },
		vergleichsShot: null
	});
	expect(nachher.verlauf.shots[0].duell).toMatchObject(ohneIhn);
	expect(nachher.verlauf.shots[0].duell).not.toHaveProperty('vergleichsShotId');
	expect(await fragen('shotAnsehen', { shotId: verglichener })).toEqual(
		await fragen('shotAnsehen', { shotId: 'gibt-es-nicht' })
	);

	shotAendern({ id: mitDuell, keinShot: true, jetzt: spaeter() });
	expect(JSON.stringify(await alles())).not.toContain(mitDuell);
});

test('/mcp antwortet bei jedem Tool nur mit dem MCP-Schlüssel, ein freigeschaltetes Gerät hilft nicht', async () => {
	const { bohneId, alte, erster } = mitTipps();
	const gespeichertes = () => datenbank().serialize().toString('base64');
	const eingaben: Record<string, object> = {
		rezeptVorschlagen: { bohneId, getraenk: 'latte', temperatur: 90, begruendung: 'Kühler' },
		mitrueckenVorschlagen: { bohneId, striche: -1, begruendung: 'Gealtert' },
		shotEintragen: { shotId: erster, sekundenDisplay: 36 },
		mahlgradEintragen: { bohneId, getraenk: 'latte', mahlgrad: 18 },
		besteVersionWaehlen: { rezeptversionId: alte }
	};
	const anfragen = (methode: string, tool: string, authorization?: string, mitCookie = false) =>
		schicken(
			new Request('http://localhost/mcp', {
				method: methode,
				headers: {
					accept: 'application/json, text/event-stream',
					'content-type': 'application/json',
					...(authorization !== undefined && { authorization })
				},
				body:
					methode === 'POST'
						? JSON.stringify({
								jsonrpc: '2.0',
								id: 1,
								method: 'tools/call',
								params: { name: tool, arguments: eingaben[tool] ?? {} }
							})
						: undefined
			}),
			{ mitCookie }
		);

	for (const [methode, status, tool] of [
		...[...TOOLS, ...SCHREIBENDE].map((tool) => ['POST', 200, tool] as const),
		['GET', 405, ''],
		['DELETE', 405, '']
	] as const) {
		const vorher = gespeichertes();
		for (const [authorization, mitCookie] of [
			[undefined],
			[undefined, true],
			[''],
			['Bearer'],
			[`Bearer ${SCHLUESSEL.replace('q', 'Q')}`],
			[`Bearer ${SCHLUESSEL.slice(0, -1)}`],
			[`Bearer ${SCHLUESSEL}=`],
			[SCHLUESSEL],
			[`Bearer ${PASSWORT}`],
			[`Bearer ${PASSWORT}`, true]
		] as const) {
			const antwort = await anfragen(methode, tool, authorization, mitCookie);
			expect(antwort.status, `${methode} ${authorization}`).toBe(401);
			expect(await antwort.text(), `${methode} ${authorization}`).toBe('');
		}
		expect(gespeichertes() === vorher, tool).toBe(true);
		for (const schema of ['Bearer', 'bearer']) {
			const antwort = await anfragen(methode, tool, `${schema} ${SCHLUESSEL}`);
			expect(antwort.status, `${methode} ${schema}`).toBe(status);
			const inhalt = await antwort.text();
			if (methode === 'POST') expect(inhalt).toContain('Giang');
		}
	}
});

function toolNamen(text: string): string[] {
	const inBackticks = [...text.matchAll(/`([^`]+)`/g)].map(([, name = '']) => name);
	const zusammengesetzt = text.match(/[\p{L}\p{N}_]*(?:_|(?<=[\p{L}\p{N}])\p{Lu})[\p{L}\p{N}_]*/gu);
	return [...inBackticks, ...(zusammengesetzt ?? [])];
}

async function schicken(request: Request, { mitCookie = false } = {}): Promise<Response> {
	const kekse = new Map<string, string>();
	const cookies = {
		get: (name: string) => kekse.get(name),
		set: (name: string, wert: string) => void kekse.set(name, wert)
	};
	if (mitCookie) freischalten(cookies, Date.now());

	const event = {
		url: new URL(request.url),
		cookies,
		request,
		route: { id: '/mcp' },
		isDataRequest: false,
		isRemoteRequest: false
	};
	return handle({
		event: event as unknown as Parameters<typeof handle>[0]['event'],
		resolve: async (ereignis) => fallback(ereignis as Parameters<typeof fallback>[0])
	});
}
