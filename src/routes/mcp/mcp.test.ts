import { readFileSync } from 'node:fs';
import { SkillsClient } from '@modelcontextprotocol/client/ext/skills';
import { afterEach, beforeEach, expect, test, vi } from 'vite-plus/test';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { bean, save, startingSuggestionsFor } from '#lib/server/beanCatalog/index.ts';
import { createStartingSuggestion } from '#lib/server/beanCatalog/testSetup.ts';
import {
	readTastePortrait,
	reviewsFor,
	saveReview,
	saveTastePortrait,
	type Position,
	type RebuyVerdict
} from '#lib/server/taste/index.ts';
import { startDatabase } from '#lib/server/database/index.ts';
import {
	closeDatabase,
	contentAsBase64,
	setReadOnly,
	startWithFourDrinks
} from '#lib/server/database/testSetup.ts';
import { mcpVerbinden } from '#lib/server/mcp/vorbereitung.ts';
import {
	BEGRUENDUNG_HOECHSTENS,
	duell,
	figurWaehlen,
	getraenkSchema,
	packungLeer,
	packungenVon,
	packungOeffnen,
	packungSpeichern,
	reglerSetzen,
	rezeptversionen,
	shot,
	shotAendern,
	startwerte,
	type Roestgrad
} from '#lib/server/rezeptbuch/index.ts';
import {
	eingemahlen,
	erstesRezept,
	mitDuellen,
	mitTipps,
	MUTIG,
	neueBeste,
	nichtEingemahlen,
	offeneBohne,
	rezeptAn,
	spaeter,
	urteil,
	verunglueckt
} from '#lib/server/rezeptbuch/vorbereitung.ts';
import { unlock } from '#lib/server/access/index.ts';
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
	await startDatabase(':memory:');
	figurWaehlen('G', 'bohne');
});
afterEach(() => {
	closeDatabase();
	vi.unstubAllEnvs();
	vi.useRealTimers();
});

const TOOLS = ['ueberblick', 'shotAnsehen', 'verlauf', 'bohnenSuchen', 'geschmack'] as const;
const SCHREIBENDE = [
	'rezeptVorschlagen',
	'mitrueckenVorschlagen',
	'shotEintragen',
	'mahlgradEintragen',
	'besteVersionWaehlen',
	'bohneSpeichern',
	'startrezeptVorschlagen',
	'zeugnisEintragen',
	'steckbriefSchreiben'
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
	saveReview({
		initial: kuerzel,
		bagId: packungId,
		position: { fruity: 0.3, bold: 0.7 },
		rebuyVerdict: 'immer-wieder',
		source: 'app',
		now: spaeter()
	});
	saveTastePortrait({
		initial: kuerzel,
		headline: ueberschrift,
		sentences: ['Kakao.'],
		now: spaeter()
	});
};

test.for([
	['2025-11-25', 'legacy'],
	['2026-07-28', 'auto']
] as const)(
	'ein Client mit Protokoll %s fragt die lesenden Tools, ohne Person ist Giang gemeint, und beide Skills nennen zusammen genau alle Tools',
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
		expect(liste.map(({ frontmatter }) => frontmatter.name)).toEqual(['barista', 'bohne-anlegen']);
		const genannte = new Set<string>();
		for (const eintrag of liste) {
			const pfad = `${eintrag.frontmatter.name}/SKILL.md`;
			expect(eintrag.uri).toBe(`skill://${pfad}`);
			const { skill } = await skills.get(eintrag.uri);
			expect(skill).toEqual(eintrag);
			const { bytes } = await skills.read(skill);
			expect(Buffer.from(bytes)).toEqual(readFileSync(`src/lib/server/mcp/skills/${pfad}`));
			for (const name of toolNamen(new TextDecoder().decode(bytes))) {
				expect([...TOOLS, ...SCHREIBENDE], pfad).toContain(name);
				genannte.add(name);
			}
		}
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
	expect(vorher.letzterShot).toMatchObject({
		id: erster,
		staerke: { stufe: 0, worte: 'passt so' },
		geschmack: { stufe: -1, worte: 'spitz, säuerlich' }
	});
	expect(vorher.offeneBestellungen).toContainEqual({
		bohneId,
		bohne: 'Nordlicht',
		getraenk: 'milchgetraenk',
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
				getraenk: 'milchgetraenk',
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
				entdecker: null,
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
		{ shotId, bohneId, bohne: 'Nordlicht', getraenk: 'milchgetraenk' }
	]);
	expect(nachher.letzterShot).toMatchObject({
		id: shotId,
		nummer: 4,
		mahlgrad: 20,
		laufzeit: 30,
		staerke: null,
		geschmack: null,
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
	erstes.regeln(null, 1);
	const { giang, erster, bohneId, helena } = eingemahlen();
	helena.trinken();
	const zweiter = giang.trinken();
	const neue = giang.versuch(17);
	const dritter = giang.trinken(neue);
	urteil(dritter, 'besser');
	reglerSetzen({ shotId: dritter, staerke: 1, geschmack: 0, jetzt: spaeter() });
	const { fragen } = await verbinden();
	const verlauf = (eingabe?: object) => fragen('verlauf', { ...eingabe });
	const ids = ({ shots }: { shots: { id: string }[] }) => shots.map(({ id }) => id);
	vi.setSystemTime(spaeter());

	const alles = await verlauf();
	expect(ids(alles)).toEqual([dritter, zweiter, erster, erstes.erster]);
	expect(alles).toMatchObject({ person: 'Giang', aeltere: null, weitere: null });
	expect(alles.shots[0]).toMatchObject({
		bohneId,
		getraenk: 'milchgetraenk',
		mahlgrad: 20,
		laufzeit: 30,
		staerke: { stufe: 1, worte: 'erschlägt die Milch' },
		geschmack: { stufe: 0, worte: 'passt so' },
		duell: { urteil: 'besser', folge: 'neue-beste', zaehlt: true, vergleichsShotId: zweiter }
	});
	expect(alles.shots[1]).not.toHaveProperty('verunglueckt');
	expect(alles.shots[3]).toMatchObject({ geschmack: { stufe: 1, worte: 'bitter' } });
	expect(alles.shots[3]).not.toHaveProperty('staerke');
	const gezeigte = alles.shots.map((shot: Record<string, unknown>) =>
		alles.rezeptversionen.filter(({ id }: { id: number }) => id === shot.rezeptversionId)
	);
	expect(gezeigte).toMatchObject([
		[{ bohneId, getraenk: 'milchgetraenk', dosis: 17, istBeste: true }],
		[{ bohneId, getraenk: 'milchgetraenk', dosis: 18, istBeste: false }],
		[{ bohneId, getraenk: 'milchgetraenk', dosis: 18 }],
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
	const eintragen = (angaben: Parameters<typeof save>[0]['details'], roestdatum?: string) => {
		const eingabe = {
			details: angaben,
			roastDate: roestdatum,
			source: 'app',
			now: gekauft
		} as const;
		const versuch = save(eingabe);
		if (versuch.result !== 'saved') throw new Error(`Es kam ${versuch.result}`);
		return versuch;
	};
	const { beanId: bohneId, bagId: packungId = 0 } = eintragen(
		{
			name: 'Polarlicht',
			roastLevel: 'hell',
			roaster: 'Fjordlabor',
			origin: ['ET', 'KE'],
			region: 'Sidamo',
			variety: 'Heirloom',
			processing: 'gewaschen',
			tastingNotes: ['Jasmin']
		},
		'2026-11-25'
	);
	const andere = eintragen({ name: 'Kaimauer', roastLevel: 'dunkel', roaster: 'Fjordlabor' });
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
	const alle = [bohneId, andere.beanId];
	expect(ids(await suchen()).toSorted((a, b) => a - b)).toEqual(alle);
	for (const [eingabe, treffer] of [
		[{ suche: 'fjordlabor' }, 2],
		[{ suche: 'sidamo heirloom gewaschen kenia' }, 1],
		[{ suche: 'fjordlabor sidamo kaimauer' }, 0],
		[{ roestgrad: 'dunkel' }, 1],
		[{ suche: 'polarlicht', roestgrad: 'dunkel' }, 0],
		[{ bohneId: andere.beanId }, 1]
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
	const antworten = (
		packungId: number,
		antwort: { position?: Position; rebuyVerdict?: RebuyVerdict }
	) =>
		expect(
			saveReview({ initial: 'G', bagId: packungId, source: 'app', now: spaeter(), ...antwort })
		).toBe('saved');
	const beurteilt = (roestgrad: Roestgrad, antwort: Parameters<typeof antworten>[1]) => {
		const { bohneId, packungId } = trinken(roestgrad, 1);
		packungLeer({ packungId, jetzt: spaeter() });
		antworten(packungId, antwort);
		return bohneId;
	};
	const rebuyVerdict = 'gern-mal';
	const gleicherRoestgrad = beurteilt('hell', { position: { fruity: 0.9, bold: 0.1 } });
	const weitWeg = beurteilt('mittel', { position: { fruity: 0.9, bold: 0.2 }, rebuyVerdict });
	const nurKaufurteil = beurteilt('mittel', { rebuyVerdict });

	const nah = trinken('dunkel', 2);
	verunglueckt(nah.giang.trinken());
	const espresso = mitDuellen('G', nah.bohneId, { getraenk: 'espresso' });
	espresso.trinken();
	packungLeer({ packungId: nah.packungId, jetzt: spaeter() });
	antworten(nah.packungId, { position: { fruity: 0.3, bold: 0.8 }, rebuyVerdict });
	const steckbrief = { ueberschrift: 'Kakao und Wumms.', saetze: ['Dunkel.', 'Kräftig.'] };
	saveTastePortrait({
		initial: 'G',
		headline: steckbrief.ueberschrift,
		sentences: steckbrief.saetze,
		now: spaeter()
	});
	const nurStelle = { position: { fruity: 0.9, bold: 0.1 } };
	for (const antwort of [{ rebuyVerdict: 'nicht-nochmal' }, nurStelle] as const) {
		const nachgekaufte = packungSpeichern({ bohneId: nah.bohneId, jetzt: spaeter() });
		packungOeffnen({ packungId: nachgekaufte, jetzt: spaeter() });
		nah.giang.trinken();
		packungLeer({ packungId: nachgekaufte, jetzt: spaeter() });
		antworten(nachgekaufte, antwort);
	}

	const offene = trinken('hell', 5);
	antworten(offene.packungId, { position: { fruity: 0.2, bold: 0.7 }, rebuyVerdict });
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
		getraenk: 'milchgetraenk',
		rezeptversion: { dosis: 18, ertrag: 27, temperatur: 90 }
	});
	expect(gelesenes.zeugnisse[2]).toMatchObject({ kaufurteil: null, stelle: { fruchtig: 0.9 } });

	const alle = [...ids(gelesenes).slice(0, 2), nurKaufurteil, weitWeg, gleicherRoestgrad];
	const vollstaendige = await geschmack({ alle: true });
	expect(ids(vollstaendige)).toEqual(alle);
	expect(vollstaendige.zeugnisse[2]).toMatchObject({
		stelle: null,
		kaufurteil: rebuyVerdict,
		shots: 1
	});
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
	const eingabe = {
		bohneId,
		getraenk: 'milchgetraenk',
		begruendung,
		temperatur: 90,
		mahlgrad: 18.5
	};

	const antwort = await fragen('rezeptVorschlagen', eingabe);
	expect(antwort).toEqual({
		person: 'Giang',
		bohne: { id: bohneId, name: 'Nordlicht' },
		getraenk: 'milchgetraenk',
		werte: {
			dosis: 18,
			verhaeltnis: 1.8,
			ertrag: 32.4,
			temperatur: 90,
			druckverlauf: giang.stand().beste.druckverlauf,
			mahlgrad: 18.5
		},
		link: `http://localhost/rezepte?person=G&getraenk=milchgetraenk&bohne=${bohneId}`,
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
			{ person: 'Giang', getraenk: 'milchgetraenk', von: 20, auf: 19 },
			{ person: 'Helena', getraenk: 'milchgetraenk', von: 20, auf: 19 }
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

test('rezeptVorschlagen legt mit entdecker einen Vorschlag im Entdecker-Modus ab, und ueberblick zeigt ihn neben dem Tipp nach Regeln', async () => {
	const giang = mitTipps();
	const { bohneId } = giang;
	giang.regeln(-1, null);
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter());
	const begruendung = 'Schnell und fruchtig, dafür leicht.';
	const druckverlauf = { vorbruehen: null, stufen: [{ druck: 6, dauer: 30 }], abfall: null };
	const werte = { dosis: 17, verhaeltnis: 3, temperatur: 93, druckverlauf, mahlgrad: 28 };
	const entdecker = { erwarteteLaufzeit: 12 };
	const eingabe = { bohneId, getraenk: 'milchgetraenk', begruendung, ...werte, entdecker };

	expect(await fragen('rezeptVorschlagen', eingabe)).toEqual({
		person: 'Giang',
		bohne: { id: bohneId, name: 'Nordlicht' },
		getraenk: 'milchgetraenk',
		werte: { ...werte, ertrag: 51 },
		erwarteteLaufzeit: 12,
		link: `http://localhost/rezepte?person=G&getraenk=milchgetraenk&bohne=${bohneId}`,
		wartet: null
	});
	expect((await fragen('ueberblick')).offeneBohnen[0].rezepte[0]).toMatchObject({
		naechste: { grund: 'beste' },
		tipp: { von: 'regeln', grund: 'zu-schwach' },
		entdecker: { ...werte, begruendung, erwarteteLaufzeit: 12, vonClaude: true, wartet: null }
	});
	for (const laufzeit of [22, 22]) giang.trinken(undefined, { laufzeit });
	giang.annehmen();
	vi.setSystemTime(spaeter());
	expect(await fragen('rezeptVorschlagen', eingabe)).toMatchObject({ wartet: 'mitgerueckt' });
	packungLeer({ packungId: giang.packungId, jetzt: spaeter() });
	const { mahlgrad: _, ...ohneMahlgrad } = eingabe;
	expect(await fragen('rezeptVorschlagen', ohneMahlgrad)).toMatchObject({
		wartet: 'keine-offene-packung'
	});
});

test('ein Vorschlag im Entdecker-Modus außerhalb der Grenzen ändert nichts, große Sprünge innerhalb gehen', async () => {
	const giang = mitTipps();
	const { bohneId } = giang;
	giang.mutig({ temperatur: 91 });
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter());
	const vorher = contentAsBase64();
	const entdecker = { erwarteteLaufzeit: 12 };
	const rezept = {
		bohneId,
		getraenk: 'milchgetraenk',
		begruendung: 'Mutig',
		temperatur: 80,
		entdecker
	};
	const stufen = [{ druck: 10, dauer: 20 }];
	for (const [falsches, ...teile] of [
		[{ temperatur: 95 }, 'temperatur', '50 bis 94'],
		[{ dosis: 31, verhaeltnis: 5.1 }, '6 bis 30', '1 bis 5'],
		[{ druckverlauf: { vorbruehen: null, stufen, abfall: null } }, 'stufen.1.druck', '1 bis 9'],
		[{ mahlgrad: 17.3 }, 'mahlgrad', '0 bis 100', 'halben'],
		[{ mahlgrad: 100.5 }, 'mahlgrad', '0 bis 100'],
		[{ entdecker: { erwarteteLaufzeit: 0 } }, 'erwarteteLaufzeit', '0,1 bis 300'],
		[{ entdecker: { erwarteteLaufzeit: 301 } }, 'erwarteteLaufzeit', '0,1 bis 300'],
		[{ entdecker: { erwarteteLaufzeit: 12.05 } }, 'erwarteteLaufzeit', 'Schritten von 0,1'],
		[{ entdecker: { erwarteteLaufzeit: null } }, 'erwarteteLaufzeit'],
		[{ entdecker: { erwarteteLaufzeit: '12' } }, 'erwarteteLaufzeit'],
		[{ entdecker: {} }, 'erwarteteLaufzeit'],
		[{ entdecker: null }, 'entdecker'],
		[{ entdecker: true }, 'entdecker']
	] as const) {
		const { fehler } = await fragen('rezeptVorschlagen', { ...rezept, ...falsches });
		for (const teil of teile) expect(fehler, JSON.stringify(falsches)).toContain(teil);
	}
	expect(contentAsBase64()).toBe(vorher);
	expect(giang.entdecker()).toMatchObject({ temperatur: 91 });

	const weitWeg = { dosis: 6, verhaeltnis: 5, temperatur: 50, mahlgrad: 100 };
	expect(await fragen('rezeptVorschlagen', { ...rezept, ...weitWeg })).toMatchObject({
		werte: weitWeg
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
	const vorher = contentAsBase64();
	const rezept = { bohneId, getraenk: 'milchgetraenk', begruendung: 'Kühler' };
	const druckverlauf = { vorbruehen: null, stufen: [{ druck: 0, dauer: 20 }], abfall: null };
	const mitruecken = { bohneId, begruendung: 'Gealtert' };
	const wahl = { bohneId, getraenk: 'milchgetraenk' };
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
	expect(contentAsBase64()).toBe(vorher);
	expect(giang.tipp()).toMatchObject({ von: 'claude', temperatur: 91 });
});

test('die Beschreibungen der Tools nennen die Regeln für den Barista', async () => {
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
		besteVersionWaehlen: [/Nur auf Ansage/, NACH_EINEM_JA, VON_HELENA],
		bohneSpeichern: [
			/erst mit bohnenSuchen/,
			/Rate nie/,
			/die Tüte vor dem Shop/,
			/herkunft und geschmackswoerter ersetzen .* ganze Liste.* auch, was bleiben soll/,
			/Großregion .* nur, wenn weder Tüte noch Shop das Land nennen/,
			/Öffnen, leer melden und löschen geht nur in der App/
		],
		startrezeptVorschlagen: [
			/Nur bei einer neuen Bohne/,
			/erst nach einem Ja im Chat/,
			/höchstens rund 19 g/,
			/Einen Mahlgrad gibt es hier nicht/
		],
		zeugnisEintragen: [
			/nur ein, was jemand gesagt hat/,
			/nie etwas aus Shots ab/,
			/vor dem Speichern in Worten, wo die Bohne landet/,
			/warte auf ein Ja/,
			/Stelle unklar, lass sie weg/,
			/ab 0,59 eher fruchtig/,
			VON_HELENA
		],
		ueberblick: [/staerke und geschmack am letzten Shot gehen von -2 bis 2, 0 passt\./],
		verlauf: [
			/staerke und geschmack gehen von -2 bis 2, 0 passt\. Fehlen sie .* niemand eingetragen/
		],
		steckbriefSchreiben: [
			/Nur, wenn jemand darum bittet/,
			/mit geschmack und alle: true/,
			/nie aus dem alten Steckbrief/,
			/was noch unsicher ist/,
			/Abkürzungen wie „z\. B\.“.*Daten wie „am 3\. Mai“.*„…“ mitten im Satz/
		]
	})) {
		for (const regel of regeln) {
			expect(tools.find(({ name }) => name === tool)?.description, tool).toMatch(regel);
		}
	}
});

function gespeicherteBohne(
	angaben: Parameters<typeof save>[0]['details'],
	quelle: 'app' | 'claude' = 'app'
) {
	const versuch = save({ details: angaben, source: quelle, now: spaeter() });
	if (versuch.result !== 'saved') throw new Error(`Es kam ${versuch.result}`);
	return { bohneId: versuch.beanId, packungId: versuch.bagId ?? 0 };
}

test('bohneSpeichern legt eine Bohne mit allen Angaben und einer Packung im Schrank an, und bohnenSuchen findet sie', async () => {
	const { fragen } = await verbinden();
	const angaben = {
		name: 'Polarlicht',
		roestgrad: 'hell',
		roesterei: 'Fjordlabor',
		region: 'Sidamo',
		varietaet: 'Heirloom',
		anbauhoehe: '1.900 m',
		aufbereitung: 'gewaschen',
		arabicaAnteil: 100,
		entkoffeiniert: true,
		shoplink: 'https://fjordlabor.example/polarlicht'
	};
	const alles = { ...angaben, herkunft: ['Afrika', 'Äthiopien'], geschmackswoerter: ['Tee, Zimt'] };
	const antwort = await fragen('bohneSpeichern', { angaben: alles, roestdatum: '2026-12-20' });
	const { id } = antwort.bohne;
	const link = `http://localhost/bohnen/${id}`;
	const gelesene = { id, ...angaben, herkunft: ['Äthiopien'], geschmackswoerter: ['Tee', 'Zimt'] };
	const packung = { id: expect.any(Number), roestdatum: '2026-12-20' };
	expect(antwort).toEqual({ bohne: gelesene, packung, link });
	expect(bean(id)).toMatchObject({ source: 'claude', origin: ['ET'] });

	const ausAfrika = { name: 'Kaimauer', roestgrad: 'dunkel', herkunft: ['Afrika'] };
	expect(await fragen('bohneSpeichern', { angaben: ausAfrika })).toMatchObject({
		bohne: { ...ausAfrika, roesterei: null },
		packung: { roestdatum: null }
	});
	expect((await fragen('bohnenSuchen', { suche: 'polarlicht äthiopien' })).bohnen).toEqual([
		{ ...gelesene, zustand: 'im-schrank', link, packungen: [packung], rezepte: [] }
	]);
	expect((await fragen('bohnenSuchen', { suche: 'kaimauer afrika' })).bohnen).toHaveLength(1);
});

test('ohne Röstgrad oder mit einem unbekannten speichert bohneSpeichern keine Bohne', async () => {
	const { fragen } = await verbinden();
	const vorher = contentAsBase64();
	const angaben = { name: 'Polarlicht', geschmackswoerter: ['Kakao'] };
	expect(await fragen('bohneSpeichern', { angaben })).toEqual({
		fehler: expect.stringMatching(/Frag nach.*hell, mittel oder dunkel.*rate nicht aus Farbe/)
	});
	for (const roestgrad of ['blond', '', null]) {
		const unbekannt = { angaben: { ...angaben, roestgrad }, trotzdem: true };
		expect(await fragen('bohneSpeichern', unbekannt)).toEqual({
			fehler: expect.stringContaining('Röstgrad')
		});
	}
	expect(contentAsBase64() === vorher).toBe(true);
});

test('bohneSpeichern berichtigt nur, was genannt ist, und null oder eine leere Liste leert ein Feld', async () => {
	const { bohneId, packungId } = gespeicherteBohne({
		name: 'Polarlicht',
		roastLevel: 'hell',
		roaster: 'Fjordlabor',
		origin: ['ET'],
		region: 'Sidamo',
		variety: 'Heirloom',
		altitude: '1.900 m',
		processing: 'gewaschen',
		arabicaShare: 90,
		isDecaf: true,
		tastingNotes: ['Tee', 'Zimt'],
		shopLink: 'https://fjordlabor.example/polarlicht',
		pastelColor: 'minze'
	});
	createStartingSuggestion(bohneId, 'espresso', MUTIG, 'Mehr Süße');
	packungOeffnen({ packungId, jetzt: spaeter() });
	const wahl = { kuerzel: 'G', bohneId, getraenk: 'milchgetraenk' } as const;
	mitDuellen('G', bohneId).stellen(20);
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter());
	const stand = () => ({
		rezepte: rezeptversionen(wahl),
		vorschlaege: startingSuggestionsFor(bohneId),
		packungen: packungenVon(bohneId)
	});
	const [angaben, weiteres] = [bean(bohneId), stand()];
	const berichtigen = (genannte: object) =>
		fragen('bohneSpeichern', { bohneId, angaben: genannte });

	const antwort = await berichtigen({ region: 'Guji' });
	expect(antwort).toMatchObject({
		bohne: { region: 'Guji', varietaet: 'Heirloom' },
		packung: null
	});
	expect(bean(bohneId)).toEqual({ ...angaben, region: 'Guji' });
	await berichtigen({ roestgrad: 'mittel', roesterei: null, arabicaAnteil: null, herkunft: [] });
	await berichtigen({ geschmackswoerter: null, entkoffeiniert: false });
	expect(bean(bohneId)).toEqual({
		...angaben,
		region: 'Guji',
		roastLevel: 'mittel',
		roaster: null,
		arabicaShare: null,
		origin: [],
		tastingNotes: [],
		isDecaf: false
	});
	expect(stand()).toEqual(weiteres);
});

test('eine neue Packung bleibt zu, und derselbe Aufruf legt zwei Minuten lang nichts zweimal an', async () => {
	const { bohneId, packungId } = eingemahlen();
	const { fragen } = await verbinden();
	const beginn = spaeter().getTime();
	vi.setSystemTime(beginn);
	const packungen = () => packungenVon(bohneId).toReversed();
	const [offene] = packungen();
	expect(offene).toMatchObject({ geoeffnetAm: expect.any(Date), eingemahlen: true });
	const nachgekauft = { bohneId, neuePackung: true, roestdatum: '2026-12-20' };
	const neue = (await fragen('bohneSpeichern', nachgekauft)).packung;
	expect(neue).toEqual({ id: expect.any(Number), roestdatum: '2026-12-20' });
	expect(packungen()).toEqual([
		offene,
		expect.objectContaining({ id: neue.id, geoeffnetAm: null, leerAm: null })
	]);

	for (const roestdatum of ['2026-12-18', null]) {
		await fragen('bohneSpeichern', { bohneId, packungId, roestdatum });
		expect(packungen()[0]).toEqual({ ...offene, roestdatum });
	}

	const angaben = { name: 'Polarlicht', roestgrad: 'hell', roesterei: 'Fjordlabor' };
	const angelegte = (await fragen('bohneSpeichern', { angaben })).bohne.id;
	const nichtNochmal = async (eingabe: object, kennung: number) => {
		const vorher = contentAsBase64();
		for (const trotzdem of [undefined, true]) {
			expect(await fragen('bohneSpeichern', { ...eingabe, trotzdem })).toEqual({
				fehler: expect.stringMatching(
					new RegExp(
						`nichts gespeichert: Bohne ${kennung}\\b.*schon im Katalog.*bohneId und ohne neuePackung.*App`
					)
				)
			});
		}
		expect(contentAsBase64() === vorher).toBe(true);
	};
	await nichtNochmal({ ...nachgekauft, angaben: { region: 'Guji' } }, bohneId);
	await nichtNochmal({ angaben: { ...angaben, region: 'Guji', name: ' polarlicht ' } }, angelegte);
	const andere = [{ packungId, istLeer: true }];
	packungOeffnen({ packungId: neue.id, andere, jetzt: new Date(beginn) });
	vi.setSystemTime(beginn + 2 * MINUTE);
	await nichtNochmal(nachgekauft, bohneId);
	vi.setSystemTime(beginn + 2 * MINUTE + 1);
	expect(await fragen('bohneSpeichern', nachgekauft)).toMatchObject({ packung: { id: 4 } });
});

test('bohneSpeichern erkennt Doppelte wie das Formular und nennt je nach Fall den Weg weiter', async () => {
	const fjord = { name: 'Kiruna', roestgrad: 'hell', roesterei: 'Fjordlabor' } as const;
	const inCatalog = { name: 'Kiruna', roastLevel: 'hell', roaster: 'Fjordlabor' } as const;
	const { bohneId: kiruna } = gespeicherteBohne(inCatalog);
	const { bohneId: andere } = gespeicherteBohne({ ...inCatalog, name: 'Polarlicht' });
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter().getTime() + STUNDE);
	const vorher = contentAsBase64();
	const gefunden = new RegExp(`bohneId ${kiruna}, Kiruna, Fjordlabor, hell`);

	for (const angaben of [
		{ ...fjord, name: 'KIRUNA' },
		{ ...fjord, roesterei: undefined }
	]) {
		const { fehler } = await fragen('bohneSpeichern', { angaben });
		expect(fehler).toMatch(gefunden);
		expect(fehler).toMatch(/neuePackung: true.*jemand gesagt.*trotzdem: true/);
	}
	const umbenennen = { bohneId: andere, angaben: { name: 'Kiruna' } };
	const { fehler } = await fragen('bohneSpeichern', umbenennen);
	expect(fehler).toMatch(gefunden);
	expect(fehler).toMatch(/doppelt im Katalog.*in der App.*trotzdem: true/);
	expect(fehler).not.toContain('neuePackung');
	expect(contentAsBase64() === vorher).toBe(true);

	expect(await fragen('bohneSpeichern', { ...umbenennen, trotzdem: true })).toMatchObject({
		bohne: { id: andere, name: 'Kiruna' }
	});
	const nochEine = await fragen('bohneSpeichern', { angaben: fjord, trotzdem: true });
	expect([kiruna, andere]).not.toContain(nochEine.bohne.id);
	const ohneDoppelte = { ...fjord, roestgrad: 'dunkel' };
	expect(await fragen('bohneSpeichern', { angaben: ohneDoppelte })).not.toHaveProperty('fehler');
});

test('aus startrezeptVorschlagen wird beim ersten Antippen genau dieses Rezept, ein bestehendes ändert es nie', async () => {
	const { bohneId } = offeneBohne('hell');
	const { fragen } = await verbinden();
	const vorschlagen = (eingabe: object) =>
		fragen('startrezeptVorschlagen', { bohneId, ...eingabe });
	const { abstand: _, ...mutig } = { ...MUTIG, temperatur: 93 };
	const milch = { ...mutig, begruendung: 'Die Rösterei empfiehlt es' };
	const volle = 'x'.repeat(BEGRUENDUNG_HOECHSTENS);
	await vorschlagen({ milch: { begruendung: 'Der alte' } });
	const antwort = await vorschlagen({ milch, espresso: { dosis: 17, begruendung: volle } });
	const espresso = { ...startwerte('hell', 'espresso'), dosis: 17, begruendung: volle };
	expect(antwort).toMatchObject({
		bohne: { id: bohneId, name: 'Nordlicht' },
		vorschlaege: [
			{ art: 'milch', ...milch, ertrag: 38 },
			{ art: 'espresso', ...espresso, ertrag: 42.5 }
		],
		link: `http://localhost/bohnen/${bohneId}`,
		wartet: expect.stringContaining('Antippen')
	});
	const [gefundene] = (await fragen('bohnenSuchen', { bohneId })).bohnen;
	expect(gefundene.startvorschlaege).toEqual([
		{ art: 'milch', ...milch },
		{ art: 'espresso', ...espresso }
	]);

	for (const [eingabe, teile] of [
		[{ milch: { ...milch, temperatur: 95 } }, ['milch.temperatur', '50 bis 94']],
		[{ milch, espresso: { ...espresso, dosis: 31 } }, ['espresso.dosis', '6 bis 30']],
		[{ milch: { ...milch, mahlgrad: 20 } }, ['mahlgrad']],
		[{ milch: { ...milch, begruendung: `${volle}x` } }, ['300 Zeichen']]
	] as const) {
		const { fehler } = await vorschlagen(eingabe);
		for (const teil of teile) expect(fehler).toContain(teil);
	}
	for (const [getraenk, erwartet] of [
		['milchgetraenk', milch],
		['espresso', espresso]
	] as const) {
		expect(erstesRezept('G', bohneId, getraenk)).toMatchObject({
			herkunft: 'startvorschlag',
			beste: { ...erwartet, nummer: 1 }
		});
	}
	const alleVersionen = () =>
		getraenkSchema.options.flatMap((getraenk) =>
			rezeptversionen({ kuerzel: 'G', bohneId, getraenk })
		);
	const vorher = alleVersionen();
	for (const eingabe of [{ milch }, { espresso }, { milch, espresso }]) {
		expect((await vorschlagen(eingabe)).fehler).toMatch(/schon ein Rezept.*rezeptVorschlagen/);
	}
	expect(alleVersionen()).toEqual(vorher);
});

test('zeugnisEintragen speichert Stelle, Kaufurteil oder beides, und jede Antwort behält ihre eigene Herkunft', async () => {
	const { giang, helena, packungId, bohneId } = eingemahlen();
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter());
	const stelle = { fruchtig: 0.2, kraeftig: 0.7 };
	const eintragen = (antwort: object) => fragen('zeugnisEintragen', { packungId, ...antwort });
	const vorher = contentAsBase64();
	expect((await eintragen({ stelle })).fehler).toMatch(/Giang.*zu wenige gültige Shots.*fünf/);
	expect(await eintragen({ stelle, packungId: 999 })).toEqual({
		fehler: expect.stringMatching(/Diese Packung gibt es nicht. bohnenSuchen nennt/)
	});
	expect((await eintragen({})).fehler).toContain('mindestens eins');
	expect(contentAsBase64() === vorher).toBe(true);
	for (let i = 0; i < 4; i++) giang.trinken();
	helena.trinken();

	const gemeinsames = {
		person: 'Giang',
		bohne: { id: bohneId, name: 'Nordlicht' },
		link: `http://localhost/zeugnis/${packungId}?person=G`
	};
	expect(await eintragen({ kaufurteil: 'gern-mal' })).toEqual({
		...gemeinsames,
		stelle: null,
		kaufurteil: 'gern-mal',
		fehlt: ['stelle']
	});
	const herkunft = (kuerzel: string) => {
		const zeugnis = reviewsFor(packungId)?.persons.find((eines) => eines.initial === kuerzel);
		return [
			zeugnis?.position && zeugnis.source,
			zeugnis?.rebuyVerdict && zeugnis.rebuyVerdictSource
		];
	};
	const inDerApp = (
		kuerzel: string,
		antwort: { position?: Position; rebuyVerdict?: RebuyVerdict }
	) =>
		saveReview({ initial: kuerzel, bagId: packungId, ...antwort, source: 'app', now: spaeter() });
	expect(herkunft('G')).toEqual([null, 'claude']);
	inDerApp('G', { position: { fruity: 0.2, bold: 0.7 } });
	expect(herkunft('G')).toEqual(['app', 'claude']);

	packungLeer({ packungId, jetzt: spaeter() });
	expect(await eintragen({ person: 'Helena', stelle })).toMatchObject({
		person: 'Helena',
		stelle: { ...stelle, worte: 'schokoladig, eher kräftig' },
		kaufurteil: null,
		fehlt: ['kaufurteil']
	});
	inDerApp('H', { rebuyVerdict: 'immer-wieder' });
	inDerApp('H', {});
	expect(herkunft('H')).toEqual(['claude', 'app']);
	expect(await eintragen({ stelle, kaufurteil: 'nicht-nochmal' })).toMatchObject({ fehlt: [] });
	expect(herkunft('G')).toEqual(['claude', 'claude']);
	inDerApp('G', { rebuyVerdict: 'gern-mal' });
	expect(herkunft('G')).toEqual(['claude', 'app']);
});

test('steckbriefSchreiben ersetzt den alten Steckbrief und lehnt mehr als zehn Sätze ab, auch versteckte', async () => {
	const { packungId } = eingemahlen();
	packungLeer({ packungId, jetzt: spaeter() });
	const { fragen } = await verbinden();
	const schreiben = (saetze: string[], ueberschrift = 'Kakao und Wumms') =>
		fragen('steckbriefSchreiben', { ueberschrift, saetze });
	expect((await schreiben(['Giang mag Kakao.'])).fehler).toMatch(/erst ein vollständiges Zeugnis/);
	beurteilen('G', packungId, 'Der alte');

	const zehn = Array.from({ length: 10 }, (_, i) => `Giang mag „Kakao (${i}).“`);
	expect(await schreiben(zehn)).toEqual({
		person: 'Giang',
		zahlDerBohnen: 1,
		link: 'http://localhost/geschmack?person=G'
	});
	const neuer = { headline: 'Kakao und Wumms', sentences: zehn, beanCount: 1 };
	expect(readTastePortrait('G')).toMatchObject(neuer);
	expect((await schreiben([...zehn, 'Einer zu viel.'])).fehler).toContain('Höchstens zehn Sätze');
	for (const zwei of [
		'Giang mag Kakao. 18 g passen gut.',
		'Giang mag Kakao! Und Nuss',
		'Giang mag „Kakao.“ Und Nuss.',
		'(Giang mag Kakao …) Und Nuss.',
		'Giang mag Nuss, z. B. Haselnuss.',
		'Giang mag ihn seit dem 3. Mai.',
		'Giang mag Kakao … und Nuss.'
	]) {
		expect((await schreiben([...zehn.slice(1), zwei])).fehler, zwei).toMatch(
			/genau ein Satz.*Abkürzungen.*Daten wie „am 3\. Mai“.*„…“ mitten im Satz/
		);
	}
	expect(readTastePortrait('G')).toMatchObject(neuer);
});

test('lehnt eins der vier Tools für Bohnen und Zeugnisse ab, ist nichts gespeichert, auch nicht der gültige Teil', async () => {
	const { giang, bohneId, packungId } = eingemahlen();
	for (let i = 0; i < 4; i++) giang.trinken();
	const doppelte = { name: 'Kiruna', roestgrad: 'hell' } as const;
	const fremde = gespeicherteBohne({ name: 'Kiruna', roastLevel: 'hell' }).packungId;
	const { fragen } = await verbinden();
	vi.setSystemTime(spaeter().getTime() + STUNDE);
	const vorher = contentAsBase64();
	const angaben = { region: 'Guji' };
	const packung = { bohneId, angaben, packungId };
	const milch = { begruendung: 'Kühler', temperatur: 90 };
	const kaufurteil = 'gern-mal';

	for (const [tool, eingabe, grund] of [
		['bohneSpeichern', {}, 'Name fehlt'],
		['bohneSpeichern', { angaben: { ...doppelte, sorte: 'Arabica' } }, 'sorte'],
		['bohneSpeichern', { bohneId }, 'was sich ändern soll'],
		['bohneSpeichern', { bohneId, angaben: {}, trotzdem: true }, 'was sich ändern soll'],
		['bohneSpeichern', { bohneId: 999, angaben }, 'bohnenSuchen nennt'],
		[
			'bohneSpeichern',
			{ bohneId, angaben: { ...angaben, herkunft: ['Narnia'] } },
			'„Narnia“ kennt die App nicht. Nenn den deutschen Namen in genauer Schreibung wie „Äthiopien“ oder den Ländercode wie „ET“. Passt beides nicht, lass herkunft in diesem Aufruf ganz weg.'
		],
		[
			'bohneSpeichern',
			{ bohneId, angaben: { ...angaben, entkoffeiniert: null } },
			'entkoffeiniert'
		],
		['bohneSpeichern', { bohneId, angaben: { geschmackswoerter: ['Tee', ' '] } }, 'leer'],
		['bohneSpeichern', { bohneId, angaben: { pastellfarbe: 'minze' } }, 'pastellfarbe'],
		['bohneSpeichern', { bohneId, neuePackung: true, angaben: doppelte }, 'doppelt'],
		['bohneSpeichern', { ...packung, neuePackung: true, roestdatum: '2026-12-20' }, 'nicht beides'],
		['bohneSpeichern', { ...packung, packungId: fremde, roestdatum: null }, 'gehört nicht'],
		['bohneSpeichern', { bohneId, angaben, roestdatum: null }, 'Zu welcher Packung'],
		['bohneSpeichern', packung, 'Nenn roestdatum'],
		['bohneSpeichern', { packungId, roestdatum: '2026-12-20' }, 'auch die bohneId'],
		['bohneSpeichern', { ...packung, roestdatum: '2026-02-30' }, 'Datum'],
		['startrezeptVorschlagen', { bohneId }, 'milch oder espresso'],
		['startrezeptVorschlagen', { bohneId: 999, milch }, 'bohnenSuchen nennt'],
		['startrezeptVorschlagen', { bohneId, milch, espresso: milch }, 'Milchgetränk'],
		['zeugnisEintragen', { packungId, kaufurteil, stelle: { fruchtig: 0.2 } }, 'kraeftig'],
		['zeugnisEintragen', { packungId, kaufurteil, stelle: { fruchtig: 2, kraeftig: 0 } }, 'stelle'],
		['zeugnisEintragen', { packungId, kaufurteil, person: 'Helena' }, 'zu wenige'],
		['steckbriefSchreiben', { ueberschrift: 'Kakao', saetze: ['Kakao.'] }, 'Zeugnis']
	] as const) {
		const { fehler } = await fragen(tool, eingabe);
		expect(fehler, JSON.stringify(eingabe)).toContain(grund);
		expect(contentAsBase64() === vorher, JSON.stringify(eingabe)).toBe(true);
	}
});

test('zu alten Getränken lesen die Tools jeden Shot und lehnen jeden Eintrag mit dem Weg ab', async () => {
	await startWithFourDrinks(new Date());
	const { fragen } = await verbinden();
	const vorher = contentAsBase64();
	const bohneId = 1;
	for (const getraenk of ['flat-white', 'cappuccino', 'latte']) {
		for (const [tool, eingabe] of [
			['rezeptVorschlagen', { bohneId, getraenk, begruendung: 'Kühler', temperatur: 90 }],
			['mahlgradEintragen', { bohneId, getraenk, mahlgrad: 18 }],
			['shotEintragen', { nachtrag: { bohneId, getraenk }, ertrag: 36 }],
			['verlauf', { getraenk }]
		] as const) {
			expect(await fragen(tool, eingabe), `${tool} ${getraenk}`).toEqual({
				fehler: expect.stringContaining(
					'Flat White, Cappuccino und Latte sind jetzt ein Getränk. Nimm milchgetraenk.'
				)
			});
		}
	}
	expect(await fragen('besteVersionWaehlen', { rezeptversionId: 11 })).toEqual({
		fehler: expect.stringMatching(/rezeptVorschlagen als Tipp zum milchgetraenk/)
	});
	expect(await fragen('shotEintragen', { shotId: 'fw-2', urteil: 'besser' })).toEqual({
		fehler: expect.stringContaining('früheren Milch-Rezept')
	});
	expect(contentAsBase64() === vorher).toBe(true);

	const staerke = { stufe: -1, worte: 'geht in der Milch unter' };
	const verlauf = await fragen('verlauf', { getraenk: 'milchgetraenk' });
	expect(verlauf.shots).toMatchObject([
		{ id: 'ca-3', getraenk: 'cappuccino', staerke },
		{ id: 'fw-2', getraenk: 'flat-white', staerke },
		{ id: 'ca-2', getraenk: 'cappuccino' },
		{ id: 'ca-1', getraenk: 'cappuccino' },
		{ id: 'fw-1', getraenk: 'flat-white' }
	]);
	expect(await fragen('ueberblick')).toMatchObject({
		offeneDuelle: [],
		letzterShot: { id: 'ca-3', getraenk: 'cappuccino', staerke }
	});
	expect(await fragen('shotAnsehen', { shotId: 'fw-2' })).toMatchObject({
		shot: { getraenk: 'flat-white', staerke, rezeptversion: { getraenk: 'flat-white' } },
		vergleichsShot: { getraenk: 'flat-white' }
	});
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
	expect(rezepte).toHaveLength(4);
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
	setReadOnly(true);
	expect(() => figurWaehlen('H', 'tropfen')).toThrow('readonly');

	for (const [name, eingabe] of [
		['ueberblick', {}],
		['verlauf', {}],
		['verlauf', { seit: '2020-01-01', bohneId, getraenk: 'milchgetraenk' }],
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
	setReadOnly(false);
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
	const { bohneId, packungId, alte, erster, trinken } = mitTipps();
	for (let i = 0; i < 4; i++) trinken();
	const eingaben: Record<string, object> = {
		rezeptVorschlagen: {
			bohneId,
			getraenk: 'milchgetraenk',
			temperatur: 90,
			begruendung: 'Kühler',
			entdecker: { erwarteteLaufzeit: 12 }
		},
		mitrueckenVorschlagen: { bohneId, striche: -1, begruendung: 'Gealtert' },
		shotEintragen: { shotId: erster, sekundenDisplay: 36 },
		mahlgradEintragen: { bohneId, getraenk: 'milchgetraenk', mahlgrad: 18 },
		besteVersionWaehlen: { rezeptversionId: alte },
		bohneSpeichern: { bohneId, angaben: { region: 'Guji' } },
		startrezeptVorschlagen: { bohneId, espresso: { begruendung: 'Startwerte' } },
		zeugnisEintragen: {
			packungId,
			stelle: { fruchtig: 0.3, kraeftig: 0.7 },
			kaufurteil: 'gern-mal'
		},
		steckbriefSchreiben: { ueberschrift: 'Kakao', saetze: ['Giang mag Kakao.'] }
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
		const vorher = contentAsBase64();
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
		expect(contentAsBase64() === vorher, tool).toBe(true);
		for (const schema of ['Bearer', 'bearer']) {
			const antwort = await anfragen(methode, tool, `${schema} ${SCHLUESSEL}`);
			expect(antwort.status, `${methode} ${schema}`).toBe(status);
			const inhalt = await antwort.text();
			if (methode === 'POST') expect(inhalt).toMatch(/Giang|Nordlicht/);
		}
	}
});

function toolNamen(text: string): string[] {
	const inBackticks = [...text.matchAll(/`([^`]+)`/g)].map(([, name = '']) => name);
	const zusammengesetzt = text.match(
		/[\p{L}\p{N}_]*(?:_|(?<=[\p{Ll}\p{N}])\p{Lu})[\p{L}\p{N}_]*/gu
	);
	return [...inBackticks, ...(zusammengesetzt ?? [])];
}

async function schicken(request: Request, { mitCookie = false } = {}): Promise<Response> {
	const kekse = new Map<string, string>();
	const cookies = {
		get: (name: string) => kekse.get(name),
		set: (name: string, wert: string) => void kekse.set(name, wert)
	};
	if (mitCookie) unlock(cookies, Date.now());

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
