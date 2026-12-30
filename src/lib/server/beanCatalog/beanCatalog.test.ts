import { geoContains } from 'd3-geo';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { feature } from 'topojson-client';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { z } from 'zod';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { LAENDER } from '#lib/laender.ts';
import { database, startDatabase } from '../database';
import { milchprofilAnlegen } from '../maschine/vorbereitung';
import {
	erstesRezept,
	JETZT,
	nach,
	neueBeste,
	rezeptAn,
	rezeptLesen,
	spaeter,
	verunglueckt,
	VON_HAND
} from '../rezeptbuch/vorbereitung';
import {
	bestellungBeenden,
	mahlgradEintragen,
	mitrueckenVorschlagen,
	packungenLoeschen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezeptversionen,
	shotAendern,
	shotEintragen,
	ueberblick,
	type Getraenk
} from '../rezeptbuch';
import africa from './countryGuide/africa.json';
import america from './countryGuide/america.json';
import asiaAndPacific from './countryGuide/asia-and-pacific.json';
import {
	album,
	albumPostcards,
	bean,
	beansInStock,
	card,
	cardSnapshot,
	detailsSchema,
	image,
	postcards,
	prepareImage,
	remove,
	save,
	saveImage,
	saveStartingSuggestion,
	search,
	startingSuggestionsFor,
	worldMap
} from './index';
import { createStartingSuggestion } from './testSetup';

beforeEach(() => startDatabase(':memory:'));
afterEach(() => database().close());

type Input = Parameters<typeof save>[0];

const NORDLICHT: Input['details'] = { name: 'Nordlicht', roastLevel: 'mittel' };
const WITHOUT_DETAILS = {
	roaster: null,
	arabicaShare: null,
	isDecaf: false,
	origin: [],
	tastingNotes: [],
	shopLink: null,
	processing: null,
	region: null,
	variety: null,
	altitude: null
};
const EVERYTHING: Input['details'] = {
	name: 'Doppelpass',
	roastLevel: 'hell',
	roaster: 'Kutterkaffee',
	arabicaShare: 80,
	isDecaf: true,
	origin: ['KE', 'BR'],
	tastingNotes: ['Kakao', 'Haselnuss', 'Kirsche', 'Honig', 'Jasmin'],
	shopLink: 'https://kutterkaffee.de/doppelpass',
	pastelColor: 'minze',
	processing: 'gewaschen',
	region: 'Nyeri',
	variety: 'SL28',
	altitude: '1.700 m'
};

function newBean(details: Input['details'], more: Partial<Input> = {}) {
	const attempt = save({ details, source: 'app', now: JETZT, ...more });
	if (attempt.result !== 'saved') throw new Error('The bean already exists');
	const { beanId, bagId = 0 } = attempt;
	return { beanId, bagId };
}

const create = (...input: Parameters<typeof newBean>) => newBean(...input).beanId;

test('name and roast level are enough, and all details come back exactly as given', () => {
	const created = { source: 'app', createdAt: JETZT, hasShots: false };
	expect(bean(create(NORDLICHT))).toEqual({
		...NORDLICHT,
		...WITHOUT_DETAILS,
		pastelColor: 'himmel',
		...created
	});
	expect(bean(create(EVERYTHING))).toEqual({ ...EVERYTHING, ...created });
	expect(bean(99)).toBeNull();
});

test('the messages of the bean form stay German', () => {
	const messages = (shopLink: string) =>
		detailsSchema
			.safeParse({ name: ' ', shopLink })
			.error?.issues.map(({ path, message }) => [path.join('.'), message]);
	expect(messages('kutterkaffee')).toContainEqual(['shopLink', 'Das ist kein gültiger Link.']);
	expect(messages('ftp://kutterkaffee.de')).toEqual([
		['name', 'Der Name fehlt.'],
		['roastLevel', 'Wähle einen Röstgrad.'],
		['shopLink', 'Der Link muss mit http:// oder https:// anfangen.']
	]);
});

const rows = (table: 'bohne' | 'packung') => database().prepare(`SELECT * FROM ${table}`).all();

test.for<[string, { roastDate?: string } & Record<string, unknown>]>([
	['an empty name', { name: '' }],
	['a name of whitespace only', { name: ' \t ' }],
	['an unknown roast level', { roastLevel: 'blond' }],
	['six tasting notes', { tastingNotes: ['a', 'b', 'c', 'd', 'e', 'f'] }],
	['the same tasting note twice', { tastingNotes: ['Öl', 'öl '] }],
	['the same country twice', { origin: ['KE', 'KE'] }],
	['an unknown country', { origin: ['XX'] }],
	['101 % arabica', { arabicaShare: 101 }],
	['a shop link with javascript:', { shopLink: 'javascript:alert(1)' }],
	['an invalid roast date', { roastDate: '2026-02-30' }]
])('%s saves neither bean nor bag', ([, { roastDate, ...wrong }]) => {
	expect(() => create({ ...NORDLICHT, ...wrong }, { roastDate })).toThrow();
	expect([rows('bohne'), rows('packung')]).toEqual([[], []]);
});

const BLEND = ['suedamerika', 'KE', 'asien-pazifik'];

test.for<[string, string[], string[] | 'rejected']>([
	['macro-region before its country', ['suedamerika', 'afrika', 'BR'], ['afrika', 'BR']],
	['macro-region after its country', ['BR', 'suedamerika', 'afrika'], ['BR', 'afrika']],
	['a country outside the fixed 26', ['mittelamerika', 'CU'], ['CU']],
	['a country without a macro-region', ['US', 'mittelamerika'], ['US', 'mittelamerika']],
	['a blend', BLEND, BLEND],
	[
		'only macro-regions',
		['mittelamerika', 'suedamerika', 'afrika', 'asien-pazifik'],
		['mittelamerika', 'suedamerika', 'afrika', 'asien-pazifik']
	],
	['the same macro-region twice', ['afrika', 'afrika'], 'rejected'],
	['an unknown macro-region', ['europa'], 'rejected']
])('a country replaces only its own macro-region: %s', ([, entered, expected]) => {
	const details = { ...NORDLICHT, origin: entered };
	const corrected = create({ ...NORDLICHT, name: 'Korrigierte' });
	const correct = () => newBean({ ...details, name: 'Korrigierte' }, { id: corrected });
	if (expected === 'rejected') {
		expect(() => create(details)).toThrow();
		expect(correct).toThrow();
		return;
	}
	const created = create(details);
	correct();
	for (const id of [created, corrected]) {
		expect(bean(id)?.origin).toEqual(expected);
		expect(card(id)?.origin).toEqual(expected);
	}
});

test('an unopened bag is created together with the bean, or neither of them', () => {
	const { beanId, bagId } = newBean(NORDLICHT, { roastDate: '2026-12-01' });
	expect(search()).toEqual([
		{
			id: beanId,
			...NORDLICHT,
			...WITHOUT_DETAILS,
			pastelColor: 'himmel',
			source: 'app',
			state: 'unopened',
			unopenedBags: 1,
			roastDate: '2026-12-01',
			openedAt: null,
			openBagId: null,
			nextBagId: bagId,
			imageChangedAt: null,
			grindSettings: []
		}
	]);
	expect(rows('packung')).toMatchObject([{ id: bagId, roestdatum: '2026-12-01' }]);
	expect(packungOeffnen({ packungId: bagId, jetzt: JETZT })).toBe('geoeffnet');

	database().exec(`
		CREATE TEMP TRIGGER bag_fails BEFORE INSERT ON packung
		BEGIN SELECT RAISE(ABORT, 'The cupboard is full'); END`);
	expect(() => create({ ...NORDLICHT, name: 'Südlicht' })).toThrow('The cupboard is full');
	expect(search()).toHaveLength(1);
});

function duplicates(details: Input['details'], id?: number) {
	const before = [rows('bohne'), rows('packung')];
	const attempt = save({ id, details, source: 'app', now: JETZT });
	if (attempt.result === 'saved') return [];
	expect([rows('bohne'), rows('packung')]).toEqual(before);
	return attempt.beans.map((one) => one.id);
}

test('the app warns about duplicates until someone knows better', () => {
	const mill = { name: 'Gustav Gans', roastLevel: 'dunkel', roaster: 'ÖL  Mühle' } as const;
	const gustav = create(mill);
	const same = { ...mill, name: 'gustav  GANS', roaster: 'öl mühle' };
	expect(duplicates(same)).toEqual([gustav]);
	expect(duplicates({ ...mill, roaster: null })).toEqual([gustav]);
	const other = create({ ...mill, roaster: 'Halbmond' });
	const lighter = create({ ...mill, roastLevel: 'hell' });

	const withoutRoaster = create({ ...mill, roaster: null }, { force: true });
	expect(duplicates(same)).toEqual([gustav, withoutRoaster]);
	expect(duplicates({ ...mill, roaster: null })).toEqual([withoutRoaster, other, gustav]);
	expect(create(same, { force: true })).toBeGreaterThan(withoutRoaster);

	const kiruna = create({ name: 'Kiruna', roastLevel: 'hell', roaster: 'Fjordlabor' });
	expect(duplicates({ name: 'Kiruna', roastLevel: 'hell' }, kiruna)).toEqual([]);
	expect(duplicates({ ...same, region: 'Sidamo' }, gustav)).toEqual([]);
	expect(duplicates({ ...mill, roastLevel: 'hell', name: 'Gustav' }, lighter)).toEqual([]);
	expect(duplicates({ ...mill, roaster: 'Halbmond', region: 'Sidamo' }, other)).toEqual([]);
	expect(duplicates({ ...mill, roaster: 'Halbmond' }, lighter)).toEqual([other, withoutRoaster]);
	expect(create({ ...mill, roaster: 'Halbmond' }, { id: lighter, force: true })).toBe(lighter);
});

test('a correction replaces all details, but neither bags nor recipes', () => {
	const { beanId, bagId } = newBean(EVERYTHING, { source: 'claude' });
	packungOeffnen({ packungId: bagId, jetzt: JETZT });
	const bags = rows('packung');
	const first = erstesRezept('G', beanId, 'milchgetraenk').beste;
	neueBeste(first.id, { ...first, dosis: 20, abstand: 1 });
	erstesRezept('H', beanId, 'milchgetraenk');
	const recipes = () =>
		[
			['G', 'milchgetraenk'],
			['H', 'milchgetraenk']
		].map(([initial = '', drink]) => [
			rezeptLesen(initial, beanId, drink as Getraenk),
			rezeptversionen({ kuerzel: initial, bohneId: beanId, getraenk: drink as Getraenk })
		]);
	const before = recipes();

	const corrected = { name: 'Doppelpass 2', roastLevel: 'dunkel' } as const;
	expect(save({ id: beanId, details: corrected, source: 'app', now: spaeter() })).toEqual({
		result: 'saved',
		beanId
	});
	expect(bean(beanId)).toEqual({
		...corrected,
		...WITHOUT_DETAILS,
		pastelColor: 'minze',
		source: 'claude',
		createdAt: JETZT,
		hasShots: false
	});
	save({
		id: beanId,
		details: { ...EVERYTHING, roastLevel: 'dunkel' },
		source: 'app',
		now: JETZT
	});
	expect(bean(beanId)).toMatchObject({ ...EVERYTHING, roastLevel: 'dunkel' });
	expect(rows('packung')).toEqual(bags);
	expect(recipes()).toEqual(before);

	expect(erstesRezept('G', beanId, 'espresso').beste).toMatchObject({
		temperatur: 90,
		verhaeltnis: 2,
		druckverlauf: { vorbruehen: null }
	});
	expect(() => create(NORDLICHT, { id: 99 })).toThrow('99');
});

test('a stored pressure curve is read with English fields and written back character for character', () => {
	const stored =
		'{"vorbruehen":{"dauer":8,"druck":3,"durchfluss":4},"stufen":[{"druck":9,"dauer":10},{"druck":7,"dauer":12}],"abfall":{"dauer":5,"druck":2}}';
	const beanId = create(NORDLICHT);
	database()
		.prepare(`INSERT INTO startvorschlag VALUES (?, 'espresso', 18, 2, 92, ?, 'Süßer', ?)`)
		.run(beanId, stored, JETZT.toISOString());

	const [{ kind, ...suggestion } = expect.fail()] = startingSuggestionsFor(beanId);
	expect(kind).toBe('espresso');
	expect(suggestion.pressureCurve).toEqual({
		preinfusion: { duration: 8, pressure: 3, flow: 4 },
		stages: [
			{ pressure: 9, duration: 10 },
			{ pressure: 7, duration: 12 }
		],
		decline: { duration: 5, pressure: 2 }
	});
	expect(saveStartingSuggestion({ beanId, milch: suggestion, now: JETZT })).toEqual({
		result: 'saved'
	});
	expect(database().prepare('SELECT druckverlauf FROM startvorschlag').pluck().all()).toEqual([
		stored,
		stored
	]);
});

test('the shelf names the state of every bean, and what came in last is in front', () => {
	const add = (name: string, minutes: number) =>
		newBean({ ...NORDLICHT, name }, { now: nach(minutes * MINUTE) });
	const open = (bagId: number, minutes: number) =>
		packungOeffnen({ packungId: bagId, jetzt: nach(minutes * MINUTE) });
	const finish = (bagId: number, minutes: number) =>
		packungLeer({ packungId: bagId, jetzt: nach(minutes * MINUTE) });
	const rebuy = (beanId: number, minutes: number) =>
		packungSpeichern({ bohneId: beanId, jetzt: nach(minutes * MINUTE) });

	const openedLate = add('Spät offen', 0);
	const openedEarlier = add('Früher offen', 1);
	const rebought = add('Nachgekauft', 2);
	const unopened = add('Im Schrank', 3);
	const simultaneous = add('Gleichzeitig', 3);
	const emptiedLast = add('Zuletzt leer', 4);
	const emptiedEarlier = add('Früher leer', 5);

	open(openedEarlier.bagId, 20);
	rebuy(openedEarlier.beanId, 50);
	open(openedLate.bagId, 21);
	open(rebought.bagId, 22);
	expect(() => finish(rebuy(rebought.beanId, 30), 31)).toThrow('noch zu');
	finish(rebought.bagId, 40);
	open(emptiedLast.bagId, 23);
	open(emptiedEarlier.bagId, 24);
	finish(emptiedEarlier.bagId, 41);
	finish(emptiedLast.bagId, 42);
	finish(emptiedEarlier.bagId, 60);

	const shelf = (state: string) =>
		search()
			.filter((one) => one.state === state)
			.map((one) => [one.name, one.unopenedBags]);
	expect(shelf('open')).toEqual([
		['Spät offen', 0],
		['Früher offen', 1]
	]);
	expect(shelf('unopened')).toEqual([
		['Nachgekauft', 1],
		['Gleichzeitig', 1],
		['Im Schrank', 1]
	]);
	expect(simultaneous.beanId).toBeGreaterThan(unopened.beanId);
	expect(shelf('finished')).toEqual([
		['Zuletzt leer', 0],
		['Früher leer', 0]
	]);
});

test('shelf and card show the same bag and the known grind settings of both persons', () => {
	const { beanId, bagId } = newBean(EVERYTHING, { source: 'claude', roastDate: '2026-12-01' });
	const rebuy = (roastDate: string, now: Date) =>
		packungSpeichern({ bohneId: beanId, roestdatum: roastDate, jetzt: now });
	const expectBean = (
		state: string,
		roastDate: string,
		openedAt: Date | null,
		bags: { opened?: number; next?: number; unopenedBags?: number } = {}
	) => {
		const { opened = null, next = null, unopenedBags: unopened = 0 } = bags;
		expect(card(beanId)).toMatchObject({
			state,
			roastDate,
			openedAt,
			unopenedBags: unopened,
			openBagId: opened,
			nextBagId: next
		});
		expect(search()).toContainEqual(card(beanId));
		expect(beansInStock()).toEqual(search().filter((one) => one.state !== 'finished'));
		return expect(card(beanId)?.grindSettings);
	};
	const inBetween = create(NORDLICHT, { now: nach(MINUTE / 2) });

	const second = rebuy('2026-12-10', nach(MINUTE));
	const third = rebuy('2026-12-20', nach(-MINUTE));
	const fourth = rebuy('2026-12-15', JETZT);
	expectBean('unopened', '2026-12-20', null, { next: third, unopenedBags: 4 }).toEqual([]);
	expect(search().map(({ id }) => id)).toEqual([beanId, inBetween]);

	packungOeffnen({ packungId: bagId, jetzt: JETZT });
	const open = { opened: bagId, next: third, unopenedBags: 3 };
	rezeptAn('H', beanId, { getraenk: 'espresso', abstand: -0.5 });
	rezeptAn('G', beanId, { getraenk: 'espresso' });
	const milkDrink = rezeptAn('G', beanId, { abstand: 1 });
	expectBean('open', '2026-12-01', JETZT, open).toEqual([]);
	milkDrink.eintragen(21.5);
	expectBean('open', '2026-12-01', JETZT, open).toEqual([
		{ initial: 'G', name: 'Giang', drink: 'milchgetraenk', grindSetting: 21.5 },
		{ initial: 'G', name: 'Giang', drink: 'espresso', grindSetting: 20.5 },
		{ initial: 'H', name: 'Helena', drink: 'espresso', grindSetting: 20 }
	]);
	expect(card(beanId)).toEqual({
		...EVERYTHING,
		id: beanId,
		source: 'claude',
		state: 'open',
		unopenedBags: 3,
		roastDate: '2026-12-01',
		openedAt: JETZT,
		openBagId: bagId,
		nextBagId: third,
		imageChangedAt: null,
		grindSettings: card(beanId)?.grindSettings
	});

	const finish = (emptied: number, minutes: number) => {
		packungOeffnen({ packungId: emptied, jetzt: nach(MINUTE) });
		packungLeer({ packungId: emptied, jetzt: nach(minutes * MINUTE) });
	};
	finish(bagId, 5);
	expectBean('unopened', '2026-12-20', null, { next: third, unopenedBags: 3 }).toEqual([]);
	finish(third, 7);
	expectBean('unopened', '2026-12-15', null, { next: fourth, unopenedBags: 2 }).toEqual([]);
	finish(second, 9);
	finish(fourth, 8);
	expectBean('finished', '2026-12-10', nach(MINUTE)).toEqual([]);

	expect(card(99)).toBeNull();
});

const shape = (width: number, height: number, background = '#d33') =>
	sharp({ create: { width, height, channels: 4, background } });

test('the album counts every country with a bean in the catalog, and further ones are added', () => {
	const collected = () =>
		album().flatMap(({ country, beans }) =>
			beans.length > 0 ? [`${country}: ${beans.map(({ name }) => name).join(', ')}`] : []
		);
	const countryGroups = Object.groupBy(album(), ({ countryGroup }) => countryGroup ?? 'none');
	expect(
		Object.entries(countryGroups).map(([countryGroup, slots]) => [countryGroup, slots?.length])
	).toEqual([
		['Amerika', 13],
		['Afrika', 7],
		['Asien und Pazifik', 6]
	]);
	expect(album().filter(({ outline }) => !outline?.startsWith('M'))).toEqual([]);
	expect(collected()).toEqual([]);

	const buy = (name: string, origin: string[]) =>
		newBean({ ...NORDLICHT, name, origin }, { now: spaeter() });
	const emptied = buy('Leere', ['BR', 'JM']);
	const blend = buy('Mischung', ['KE', 'BR']);
	packungOeffnen({ packungId: emptied.bagId, jetzt: spaeter() });
	packungOeffnen({
		packungId: blend.bagId,
		andere: [{ packungId: emptied.bagId, istLeer: false }],
		jetzt: spaeter()
	});
	const unopened = buy('Im Schrank', ['BR']);
	packungLeer({ packungId: emptied.bagId, jetzt: spaeter() });
	buy('Ohne Herkunft', []);
	const hawaii = buy('Hawaii', ['US']);
	buy('Vulkan', ['RE']);

	expect(collected()).toEqual([
		'JM: Leere',
		'BR: Mischung, Im Schrank, Leere',
		'KE: Mischung',
		'RE: Vulkan',
		'US: Hawaii'
	]);
	expect(album().slice(26)).toEqual([
		{
			country: 'RE',
			countryGroup: null,
			outline: null,
			beans: [expect.objectContaining({ name: 'Vulkan' })]
		},
		{
			country: 'US',
			countryGroup: null,
			outline: expect.stringMatching(/^M/),
			beans: [card(hawaii.beanId)]
		}
	]);

	for (const { beanId } of [blend, unopened, hawaii]) remove({ beanId });
	expect(collected()).toEqual(['JM: Leere', 'BR: Leere', 'RE: Vulkan']);
	expect(album()).toHaveLength(27);
});

test('every origin has a spot on the world map, and beans without an origin are flotsam', () => {
	const spots = () => worldMap().spots;
	const withBeans = () =>
		spots().flatMap(({ country, beans }) =>
			beans.length > 0 ? [`${country}: ${beans.map(({ name }) => name).join(', ')}`] : []
		);
	const position = { x: expect.any(Number), y: expect.any(Number) };
	const shape = expect.stringMatching(/^M/);

	expect(spots()).toHaveLength(26);
	for (const spot of spots()) expect(spot).toMatchObject({ shape, position, beans: [] });
	expect(worldMap().flotsam).toEqual([]);

	const buy = (name: string, origin: string[]) =>
		newBean({ ...NORDLICHT, name, origin }, { now: spaeter() });
	const opened = buy('Offene ohne Herkunft', []);
	packungOeffnen({ packungId: opened.bagId, jetzt: spaeter() });
	buy('Ohne Herkunft im Schrank', []);
	buy('Mischung', ['BR', 'ET']);
	buy('Hawaii', ['US']);
	buy('Merlion', ['SG']);
	buy('Vulkan', ['RE']);

	expect(withBeans()).toEqual([
		'BR: Mischung',
		'ET: Mischung',
		'RE: Vulkan',
		'SG: Merlion',
		'US: Hawaii'
	]);
	expect(spots().slice(26)).toMatchObject([
		{ country: 'RE', shape: null, position },
		{ country: 'SG', shape: null, position },
		{ country: 'US', shape, position }
	]);
	expect(worldMap().flotsam.map(({ name }) => name)).toEqual([
		'Offene ohne Herkunft',
		'Ohne Herkunft im Schrank'
	]);
});

test('every country of the list is on the world map', () => {
	const origin = LAENDER.map(({ land: country }) => country);
	create({ ...NORDLICHT, origin });

	const { spots } = worldMap();
	expect(spots.map(({ country }) => country)).toEqual(origin);
	for (const { country, position, box } of spots) {
		const { left, top, right, bottom } = box;
		expect(right - left, country).toBeGreaterThan(0);
		expect(bottom - top, country).toBeGreaterThan(0);
		expect(
			position.x >= 0 && position.x <= 1000 && position.y >= 0 && position.y <= 480,
			country
		).toBe(true);
	}
});

test.each([
	['Sidamo', 'ET', ['Sidamo']],
	['Sidama', 'ET', ['Sidamo']],
	['  sidamo ', 'ET', ['Sidamo']],
	['Harar', 'ET', ['Harrar']],
	['Guji, Harar & Sidama', 'ET', ['Sidamo', 'Guji', 'Harrar']],
	['Cerrado und Sidamo', 'BR', ['Cerrado Mineiro']],
	['Cerrado und Sidamo', 'ET', ['Sidamo']],
	['Sul-de-Minas', 'BR', ['Sul de Minas']],
	['Narino', 'CO', ['Nariño']],
	['Valle del Cauca', 'CO', ['Valle del Cauca']],
	['Valle del Cauca und Cauca', 'CO', ['Cauca', 'Valle del Cauca']],
	['Muranga', 'KE', ['Murang’a']],
	["Murang'a", 'KE', ['Murang’a']],
	['Sumatra', 'ID', ['Gayo', 'Lintong']],
	['Javanicum', 'ID', []],
	['Nyeri und Nirgendwo', 'KE', ['Nyeri']],
	['Nirgendwo', 'KE', []],
	['Galápagos', 'EC', []],
	['', 'KE', []]
] as const)('“%s” in %s names the growing regions %j', (region, country, named) => {
	create({ ...NORDLICHT, origin: [country], region });
	const { growingRegions = [] } = worldMap().spots.find((spot) => spot.country === country) ?? {};
	expect(growingRegions.filter(({ isNamed }) => isNamed).map(({ name }) => name)).toEqual(named);
});

test('cherries hang on the growing regions a bean names, and on all of them if it names none', () => {
	const growingRegionsIn = (wanted: string) =>
		worldMap().spots.find(({ country }) => country === wanted)?.growingRegions ?? [];
	const cherriesIn = (country: string) =>
		growingRegionsIn(country).flatMap(({ name, hasCherries }) => (hasCherries ? [name] : []));
	const buy = (origin: string[], region?: string) =>
		newBean({ ...NORDLICHT, name: `${origin.join()} ${region}`, origin, region });
	expect(cherriesIn('KE')).toEqual([]);

	buy(['KE'], 'Meru');
	buy(['KE'], 'Kiambu');
	expect(cherriesIn('KE')).toEqual(['Kiambu', 'Meru']);
	buy(['KE']);
	expect(cherriesIn('KE')).toEqual(expect.arrayContaining(['Kiambu', 'Meru', 'Nyeri', 'Embu']));

	buy(['BR', 'ET'], 'Chapada Diamantina und Guji');
	expect(cherriesIn('BR')).toEqual(['Chapada Diamantina']);
	expect(cherriesIn('ET')).toEqual(['Guji']);
	buy(['BR']);
	expect(growingRegionsIn('BR')[0]).toEqual({
		name: 'Chapada Diamantina',
		position: { x: expect.any(Number), y: expect.any(Number) },
		isNamed: true,
		hasCherries: true
	});
	expect(cherriesIn('BR')).toHaveLength(growingRegionsIn('BR').length);
	expect(cherriesIn('CO')).toEqual([]);
});

test('a macro-region is not an album slot but a raft on the world map', () => {
	const buy = (name: string, origin: string[]) =>
		newBean({ ...NORDLICHT, name, origin }, { now: spaeter() });
	const brazil = buy('Brasilien', ['BR']);
	const before = { album: album(), snapshot: cardSnapshot(brazil.beanId), card: worldMap() };
	expect(before.card.rafts).toEqual([]);

	const opened = buy('Offene', ['afrika', 'mittelamerika']);
	packungOeffnen({ packungId: opened.bagId, jetzt: spaeter() });
	const others = buy('Weitere', ['afrika']);

	expect(album()).toEqual(before.album);
	for (const { beanId } of [opened, others]) {
		expect(cardSnapshot(beanId)).toEqual({
			bean: card(beanId),
			countries: [],
			collected: before.snapshot.collected
		});
	}
	expect(worldMap()).toMatchObject({ spots: before.card.spots, flotsam: [] });
	const raft = { countryGroup: null, shape: null, position: { x: expect.any(Number) } };
	expect(worldMap().rafts).toMatchObject([
		{ country: 'mittelamerika', ...raft, beans: [{ name: 'Offene' }] },
		{ country: 'afrika', ...raft, beans: [{ name: 'Offene' }, { name: 'Weitere' }] }
	]);

	const { beanId: id } = others;
	newBean({ ...NORDLICHT, name: 'Weitere', origin: ['afrika', 'CU'] }, { id });
	expect(cardSnapshot(id)).toMatchObject({
		countries: [{ country: 'CU' }],
		collected: ['BR', 'CU']
	});
});

const MACRO_REGIONS = ['mittelamerika', 'suedamerika', 'afrika', 'asien-pazifik'];

test('the fixed coffee countries, nine more and the macro-regions have postcards, and every text fits on them', () => {
	const others = ['CU', 'DO', 'HT', 'VE', 'US', 'MW', 'ZM', 'PH', 'TH'];
	const withoutShares = [...MACRO_REGIONS, 'CU', 'EC'];
	const countries = [...album().map(({ country }) => country), ...others];
	expect(countries).toHaveLength(35);
	expect(Object.keys(postcards).sort()).toEqual([...countries, ...MACRO_REGIONS].sort());
	expect(Object.keys(albumPostcards).sort()).toEqual(countries.sort());

	const text = (limit: number) => z.string().trim().min(1).max(limit);
	const percent = z.int().min(0).max(100);
	const level = z.int().min(0).max(3);
	const valid = z.strictObject({
		name: text(30),
		outline: z.string().startsWith('M').nullable(),
		tagline: text(60),
		species: z
			.strictObject({ arabica: percent, robusta: percent, other: percent.optional() })
			.refine(({ arabica, robusta, other = 0 }) => arabica + robusta + other === 100)
			.optional(),
		taste: z.strictObject({
			text: text(180),
			radarChart: z.strictObject({
				chocolaty: level,
				sweetness: level,
				fruity: level,
				acidity: level,
				bitterness: level,
				body: level
			}),
			isRough: z.literal(true).optional()
		}),
		curios: z
			.array(z.strictObject({ headline: z.string().regex(/^\S+( \S+){1,4}$/), text: text(320) }))
			.min(3)
			.max(5)
			.refine((all) => new Set(all.map((one) => one.headline)).size === all.length)
	});
	for (const shown of [postcards, albumPostcards]) {
		const invalid = Object.entries(shown).filter(
			([, postcard]) => !valid.safeParse(postcard).success
		);
		expect(invalid).toEqual([]);
		expect(JSON.stringify(shown)).not.toMatch(/source|https?:/);
	}
	const without = Object.keys(postcards).filter((id) => !postcards[id]?.species);
	expect(without.sort()).toEqual(withoutShares.sort());
	expect(postcards.PH).toMatchObject({
		species: { arabica: 22, robusta: 72, other: 6 },
		taste: { radarChart: { chocolaty: 3, body: 2 } }
	});
});

const countryGuide: Record<string, { growingRegions: { entries: { name: string }[] } }> = {
	...america,
	...africa,
	...asiaAndPacific
};

test('every statement of the country guide has a source', () => {
	const sources = z.array(z.url({ protocol: /^https$/ })).min(1);
	const sourced = z.looseObject({ sources });
	const details = z.looseObject({
		tagline: sourced,
		species: sourced.optional(),
		taste: sourced,
		curios: z.array(sourced)
	});
	const country = details.extend({ growingRegions: sourced });
	const macroRegion = details.extend({
		growingRegions: z.looseObject({ entries: z.array(z.never()) })
	});
	const unsourced = Object.entries(countryGuide).filter(
		([id, entry]) => !(MACRO_REGIONS.includes(id) ? macroRegion : country).safeParse(entry).success
	);
	expect(unsourced).toEqual([]);
});

test('every growing region has a sourced point in its country and a position on the world map, or names others that it is near', () => {
	const buy = (origin: string[]) => newBean({ ...NORDLICHT, name: 'Alle Länder', origin });
	buy(Object.keys(albumPostcards));
	const spots = worldMap().spots.filter(({ country }) => country in countryGuide);
	expect(spots).toHaveLength(35);

	const outlines = readOutlines();
	const name = z.string();
	const aliases = z.array(z.string().trim().min(1)).min(1).optional();
	const source = z.url({ protocol: /^https$/ });
	const withPoint = z.strictObject({
		name,
		point: z.tuple([z.number(), z.number()]),
		source,
		aliases
	});
	const nearOthers = z.strictObject({ name, near: z.array(z.string()).min(1), aliases });
	const suspicious = spots.flatMap(({ country, growingRegions }) => {
		const { entries } = countryGuide[country]?.growingRegions ?? { entries: [] };
		const points = entries.flatMap((entry) => withPoint.safeParse(entry).data ?? []);
		const names = points.map((entry) => entry.name);
		const wrong = entries.filter((entry) => {
			const { near = [] } = nearOthers.safeParse(entry).data ?? {};
			const isSourced = names.includes(entry.name) || near.length > 0;
			return !isSourced || !near.every((other) => names.includes(other));
		});
		const outside = points.filter(
			({ point }) => !outlines.get(country)?.some((outline) => geoContains(outline, point))
		);
		const withoutPosition = names.filter(
			(one) => !growingRegions.some((spot) => spot.name === one)
		);
		return [...wrong, ...outside, ...withoutPosition].map((entry) => ({ country, entry }));
	});
	expect(suspicious).toEqual([{ country: 'EC', entry: { name: 'Galápagos' } }]);
	for (const { country, growingRegions } of spots) {
		expect(growingRegions.length, country).toBeGreaterThan(0);
		expect(growingRegions.length, country).toBeLessThanOrEqual(12);
		expect(Math.max(...growingRegions.map((one) => one.name.length)), country).toBeLessThanOrEqual(
			30
		);
		expect(JSON.stringify(growingRegions)).not.toMatch(/source|https?:|point/);
	}
});

function readOutlines() {
	const atlas = createRequire(import.meta.url).resolve('world-atlas/countries-50m.json');
	const world: Parameters<typeof feature>[0] = JSON.parse(readFileSync(atlas, 'utf8'));
	const countries = world.objects.countries && feature(world, world.objects.countries);
	if (countries?.type !== 'FeatureCollection')
		throw new Error('Natural Earth has a different structure');
	return Map.groupBy(countries.features, ({ id }) =>
		id === undefined ? undefined : new Intl.Locale(`und-${id}`).region
	);
}

async function prepare(file: Uint8Array) {
	const attempt = await prepareImage(file);
	if (attempt.result !== 'ready') throw new Error(`Got ${attempt.result}`);
	return attempt.image;
}

test('an image is saved small, upright and without metadata and replaces only the one of its bean', async () => {
	const beanId = create(NORDLICHT);
	const other = create({ ...NORDLICHT, name: 'Südlicht' });
	const saveAndRead = async (file: Uint8Array, id = beanId, now = JETZT) => {
		expect(saveImage({ beanId: id, image: await prepare(file), now })).toBe('saved');
		const saved = image(id);
		if (!saved) throw new Error('The image is missing');
		expect(saved.mediaType).toBe('image/webp');
		expect(card(id)?.imageChangedAt).toEqual(saved.changedAt);
		const { data, info } = await sharp(saved.image)
			.ensureAlpha()
			.raw()
			.toBuffer({ resolveWithObject: true });
		return {
			...(await sharp(saved.image).metadata()),
			changedAt: saved.changedAt,
			colorAt: (x: number, y: number) => [...data.subarray((y * info.width + x) * 4).subarray(0, 4)]
		};
	};
	expect(image(beanId)).toBeNull();

	const pouch = await shape(800, 1000).png().toBuffer();
	const cutOut = await saveAndRead(
		await shape(1600, 2000, '#0000')
			.composite([{ input: pouch }])
			.png()
			.toBuffer(),
		other
	);
	expect(cutOut).toMatchObject({ format: 'webp', width: 800, height: 1000, hasAlpha: true });
	expect(cutOut.colorAt(400, 500)[3]).toBe(255);
	expect(cutOut.colorAt(20, 20)[3]).toBe(0);
	const otherImage = image(other);

	const left = await shape(30, 40, '#00f').png().toBuffer();
	const landscape = await shape(60, 40)
		.composite([{ input: left, left: 0, top: 0 }])
		.withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '53/1 33/1 0/1' } })
		.withMetadata({ orientation: 6 })
		.jpeg()
		.toBuffer();
	expect(await sharp(landscape).metadata()).toMatchObject({ orientation: 6, width: 60 });
	expect(landscape.includes('Exif')).toBe(true);
	const upright = await saveAndRead(landscape);
	expect(upright).toMatchObject({ format: 'webp', width: 40, height: 60, changedAt: JETZT });
	const [red = 0, , blue = 0] = upright.colorAt(20, 8);
	expect(blue).toBeGreaterThan(red);
	const { exif, icc, iptc, xmp, orientation } = upright;
	expect([exif, icc, iptc, xmp, orientation]).toEqual(Array(5).fill(undefined));

	const small = await shape(20, 10).webp().toBuffer();
	const second = await saveAndRead(small);
	expect(second).toMatchObject({ width: 20, height: 10, changedAt: nach(1) });
	expect((await saveAndRead(small, beanId, nach(-STUNDE))).changedAt).toEqual(nach(2));
	expect(image(other)).toEqual(otherImage);
});

test('what is not an image or too large is rejected, and without a bean nothing is left behind', async () => {
	const jpeg = await shape(400, 400).jpeg().toBuffer();
	const svg =
		'<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9"/></svg>';
	const notImages = {
		SVG: Buffer.from(svg),
		HTML: Buffer.from('<!doctype html><script>alert(1)</script>'),
		GIF: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
		'empty file': Buffer.alloc(0),
		'half a JPEG': jpeg.subarray(0, jpeg.length / 2)
	};
	for (const [kind, file] of Object.entries(notImages)) {
		expect(await prepareImage(file), kind).toEqual({ result: 'not-an-image' });
	}

	const padded = (bytes: number) => Buffer.concat([jpeg, Buffer.alloc(bytes - jpeg.length)]);
	const megabyte = 1024 * 1024;
	const tooLarge = { result: 'too-large' };
	expect(await prepareImage(padded(15 * megabyte + 1))).toEqual(tooLarge);
	expect(await prepareImage(await shape(10_000, 5001).png().toBuffer())).toEqual(tooLarge);
	await prepare(padded(15 * megabyte));
	await prepare(await shape(10_000, 5000).png().toBuffer());

	const beanId = create(NORDLICHT);
	const prepared = await prepare(jpeg);
	remove({ beanId });
	expect(saveImage({ beanId, image: prepared, now: JETZT })).toBe('not-found');
	expect(allRows().bohne_bild).toEqual([]);
});

function allRows(): Record<string, unknown[]> {
	const tables = database()
		.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT GLOB 'sqlite_*'")
		.pluck()
		.all();
	return Object.fromEntries(
		tables.map((table) => [
			String(table),
			database()
				.prepare(`SELECT * FROM ${String(table)}`)
				.all()
		])
	);
}

function filledBean(name: string, fellowInitial: string) {
	const { beanId, bagId } = newBean({ ...NORDLICHT, name, origin: ['KE', 'BR'] });
	packungSpeichern({ bohneId: beanId, jetzt: JETZT });
	packungOeffnen({ packungId: bagId, jetzt: JETZT });
	const { beste: best } = erstesRezept('G', beanId, 'milchgetraenk');
	const recipeVersionId = neueBeste(best.id, { ...best, dosis: 20, abstand: 1 });
	erstesRezept('H', beanId, 'milchgetraenk');
	mahlgradEintragen({
		rezeptversionId: recipeVersionId,
		packungId: bagId,
		vorschlagId: null,
		kuerzel: 'G',
		mahlgrad: 21,
		quelle: 'app',
		jetzt: JETZT
	});
	createStartingSuggestion(beanId, 'espresso', best, 'Mehr Süße');
	database()
		.prepare(`INSERT INTO bohne_bild VALUES (?, x'00', 'image/webp', ?)`)
		.run(beanId, JETZT.toISOString());
	mitrueckenVorschlagen({ bohneId: beanId, striche: 1, begruendung: 'Gealtert', jetzt: JETZT });
	milchprofilAnlegen({
		kuerzel: fellowInitial,
		fellowId: `fellow-${beanId}`,
		rezeptversionId: recipeVersionId,
		jetzt: JETZT
	});
	return { beanId, bagId, recipeVersionId };
}

const shotFor = (target: { recipeVersionId: number; bagId: number }, timestamp = JETZT) =>
	shotEintragen({
		...VON_HAND,
		id: 'shot-1',
		rezeptversionId: target.recipeVersionId,
		packungId: target.bagId,
		bestellungId: null,
		zeitpunkt: timestamp,
		jetzt: JETZT
	});

test('removing takes everything of a bean without a shot and leaves every other row', () => {
	filledBean('Bleibt', 'G');
	const [order] = ueberblick(JETZT).flatMap(({ bestellungen: orders }) =>
		orders.filter(({ zustand: state }) => state === 'aktiv')
	);
	bestellungBeenden({ bestellungId: order?.id ?? 0, jetzt: JETZT });
	const before = allRows();
	expect(before).toMatchObject({
		bestellung: [{ zustand: 'nachtragen' }, { zustand: 'gab-keinen' }],
		mahlgrad_vorschlag: [{ zustand: 'offen' }]
	});

	const old = filledBean('Vertippt', 'H');
	const states = 'SELECT zustand FROM bestellung WHERE packung_id = ? ORDER BY id';
	expect(database().prepare(states).pluck().all(old.bagId)).toEqual(['nachtragen', 'aktiv']);
	const profile = allRows().fellow_profil?.find(
		(row) => z.object({ fellow_id: z.string() }).parse(row).fellow_id === `fellow-${old.beanId}`
	);
	const highest = () =>
		['bohne', 'packung', 'rezeptversion', 'bestellung'].map((table) =>
			Number(database().prepare(`SELECT max(id) FROM ${table}`).pluck().get())
		);
	const oldIds = highest();

	expect(remove({ beanId: old.beanId })).toBe('deleted');
	expect(allRows()).toEqual({
		...before,
		fellow_profil: [...(before.fellow_profil ?? []), { ...Object(profile), rezeptversion_id: null }]
	});

	const created = newBean({ ...NORDLICHT, name: 'Danach' });
	packungOeffnen({ packungId: created.bagId, jetzt: JETZT });
	erstesRezept('G', created.beanId, 'milchgetraenk');
	highest().forEach((id, i) => expect(id).toBeGreaterThan(oldIds[i] ?? 0));
	expect(() => shotFor(old)).toThrow('gibt es nicht');
	expect(() => remove({ beanId: old.beanId })).toThrow('gibt es nicht');
});

test.for<[string, () => void, Date?]>([
	['a valid shot', () => {}],
	['a botched shot', () => verunglueckt('shot-1')],
	['an entry “Kein Shot”', () => shotAendern({ id: 'shot-1', keinShot: true })],
	['a shot only for the history', () => {}, nach(-49 * STUNDE)]
])('with %s the bean stays with everything it has', ([, change, timestamp]) => {
	const filled = filledBean('Getrunken', 'G');
	shotFor(filled, timestamp);
	change();
	const before = allRows();
	expect(before.shot).toHaveLength(1);

	expect(remove({ beanId: filled.beanId })).toBe('has-shots');
	expect(packungenLoeschen({ bohneId: filled.beanId })).toBe('hat-shots');
	expect(allRows()).toEqual(before);
	expect(bean(filled.beanId)?.hasShots).toBe(true);
});
