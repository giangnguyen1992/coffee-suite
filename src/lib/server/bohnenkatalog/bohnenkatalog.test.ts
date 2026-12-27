import { geoContains } from 'd3-geo';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import sharp from 'sharp';
import { feature } from 'topojson-client';
import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { z } from 'zod';
import { MINUTE, STUNDE } from '#lib/dauer.ts';
import { LAENDER } from '#lib/laender.ts';
import { datenbank, datenbankStarten } from '../datenbank';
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
import {
	album,
	bild,
	bildSpeichern,
	bildVorbereiten,
	bohne,
	karte,
	kartenstand,
	loeschen,
	postkarten,
	postkartenImAlbum,
	speichern,
	suchen,
	vorraetige,
	weltkarte
} from './index';
import afrika from './landeskunde/afrika.json';
import amerika from './landeskunde/amerika.json';
import asienUndPazifik from './landeskunde/asien-und-pazifik.json';
import { startvorschlagAnlegen } from './vorbereitung';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type Eingabe = Parameters<typeof speichern>[0];

const NORDLICHT: Eingabe['angaben'] = { name: 'Nordlicht', roestgrad: 'mittel' };
const OHNE_ANGABEN = {
	roesterei: null,
	arabicaAnteil: null,
	entkoffeiniert: false,
	herkunft: [],
	geschmackswoerter: [],
	shoplink: null,
	aufbereitung: null,
	region: null,
	varietaet: null,
	anbauhoehe: null
};
const ALLES: Eingabe['angaben'] = {
	name: 'Doppelpass',
	roestgrad: 'hell',
	roesterei: 'Kutterkaffee',
	arabicaAnteil: 80,
	entkoffeiniert: true,
	herkunft: ['KE', 'BR'],
	geschmackswoerter: ['Kakao', 'Haselnuss', 'Kirsche', 'Honig', 'Jasmin'],
	shoplink: 'https://kutterkaffee.de/doppelpass',
	pastellfarbe: 'minze',
	aufbereitung: 'gewaschen',
	region: 'Nyeri',
	varietaet: 'SL28',
	anbauhoehe: '1.700 m'
};

function neueBohne(angaben: Eingabe['angaben'], weiteres: Partial<Eingabe> = {}) {
	const versuch = speichern({ angaben, quelle: 'app', jetzt: JETZT, ...weiteres });
	if (versuch.ergebnis !== 'gespeichert') throw new Error('Die Bohne gibt es schon');
	const { bohneId, packungId = 0 } = versuch;
	return { bohneId, packungId };
}

const anlegen = (...eingabe: Parameters<typeof neueBohne>) => neueBohne(...eingabe).bohneId;

test('Name und Röstgrad genügen, und alle Angaben kommen genau so zurück', () => {
	const angelegt = { quelle: 'app', angelegtAm: JETZT, hatShots: false };
	expect(bohne(anlegen(NORDLICHT))).toEqual({
		...NORDLICHT,
		...OHNE_ANGABEN,
		pastellfarbe: 'himmel',
		...angelegt
	});
	expect(bohne(anlegen(ALLES))).toEqual({ ...ALLES, ...angelegt });
	expect(bohne(99)).toBeNull();
});

const zeilen = (tabelle: 'bohne' | 'packung') =>
	datenbank().prepare(`SELECT * FROM ${tabelle}`).all();

test.for<[string, { roestdatum?: string } & Record<string, unknown>]>([
	['ein leerer Name', { name: '' }],
	['ein Name nur aus Leerraum', { name: ' \t ' }],
	['ein unbekannter Röstgrad', { roestgrad: 'blond' }],
	['sechs Geschmackswörter', { geschmackswoerter: ['a', 'b', 'c', 'd', 'e', 'f'] }],
	['dasselbe Geschmackswort zweimal', { geschmackswoerter: ['Öl', 'öl '] }],
	['dasselbe Land zweimal', { herkunft: ['KE', 'KE'] }],
	['ein unbekanntes Land', { herkunft: ['XX'] }],
	['101 % Arabica', { arabicaAnteil: 101 }],
	['ein Shoplink mit javascript:', { shoplink: 'javascript:alert(1)' }],
	['ein ungültiges Röstdatum', { roestdatum: '2026-02-30' }]
])('%s speichert weder Bohne noch Packung', ([, { roestdatum, ...falsch }]) => {
	expect(() => anlegen({ ...NORDLICHT, ...falsch }, { roestdatum })).toThrow();
	expect([zeilen('bohne'), zeilen('packung')]).toEqual([[], []]);
});

const MISCHUNG = ['suedamerika', 'KE', 'asien-pazifik'];

test.for<[string, string[], string[] | 'abgelehnt']>([
	['Großregion vor ihrem Land', ['suedamerika', 'afrika', 'BR'], ['afrika', 'BR']],
	['Großregion nach ihrem Land', ['BR', 'suedamerika', 'afrika'], ['BR', 'afrika']],
	['ein Land außerhalb der festen 26', ['mittelamerika', 'CU'], ['CU']],
	['ein Land ohne Großregion', ['US', 'mittelamerika'], ['US', 'mittelamerika']],
	['eine Mischung', MISCHUNG, MISCHUNG],
	[
		'nur Großregionen',
		['mittelamerika', 'suedamerika', 'afrika', 'asien-pazifik'],
		['mittelamerika', 'suedamerika', 'afrika', 'asien-pazifik']
	],
	['dieselbe Großregion zweimal', ['afrika', 'afrika'], 'abgelehnt'],
	['eine unbekannte Großregion', ['europa'], 'abgelehnt']
])('ein Land ersetzt nur seine eigene Großregion: %s', ([, eingegeben, erwartet]) => {
	const angaben = { ...NORDLICHT, herkunft: eingegeben };
	const korrigierte = anlegen({ ...NORDLICHT, name: 'Korrigierte' });
	const korrigieren = () => neueBohne({ ...angaben, name: 'Korrigierte' }, { id: korrigierte });
	if (erwartet === 'abgelehnt') {
		expect(() => anlegen(angaben)).toThrow();
		expect(korrigieren).toThrow();
		return;
	}
	const angelegte = anlegen(angaben);
	korrigieren();
	for (const id of [angelegte, korrigierte]) {
		expect(bohne(id)?.herkunft).toEqual(erwartet);
		expect(karte(id)?.herkunft).toEqual(erwartet);
	}
});

test('mit der Bohne entsteht eine Packung im Schrank, oder es entsteht keine von beiden', () => {
	const { bohneId, packungId } = neueBohne(NORDLICHT, { roestdatum: '2026-12-01' });
	expect(suchen()).toEqual([
		{
			id: bohneId,
			...NORDLICHT,
			...OHNE_ANGABEN,
			pastellfarbe: 'himmel',
			quelle: 'app',
			zustand: 'im-schrank',
			imSchrank: 1,
			roestdatum: '2026-12-01',
			geoeffnetAm: null,
			offenePackungId: null,
			naechstePackungId: packungId,
			bildVom: null,
			mahlgrade: []
		}
	]);
	expect(zeilen('packung')).toMatchObject([{ id: packungId, roestdatum: '2026-12-01' }]);
	expect(packungOeffnen({ packungId, jetzt: JETZT })).toBe('geoeffnet');

	datenbank().exec(`
		CREATE TEMP TRIGGER packung_scheitert BEFORE INSERT ON packung
		BEGIN SELECT RAISE(ABORT, 'Der Schrank ist voll'); END`);
	expect(() => anlegen({ ...NORDLICHT, name: 'Südlicht' })).toThrow('Der Schrank ist voll');
	expect(suchen()).toHaveLength(1);
});

function doppelte(angaben: Eingabe['angaben'], id?: number) {
	const vorher = [zeilen('bohne'), zeilen('packung')];
	const versuch = speichern({ id, angaben, quelle: 'app', jetzt: JETZT });
	if (versuch.ergebnis === 'gespeichert') return [];
	expect([zeilen('bohne'), zeilen('packung')]).toEqual(vorher);
	return versuch.bohnen.map((eine) => eine.id);
}

test('die App warnt vor Doppelten, bis man es besser weiß', () => {
	const muehle = { name: 'Gustav Gans', roestgrad: 'dunkel', roesterei: 'ÖL  Mühle' } as const;
	const gustav = anlegen(muehle);
	const gleiche = { ...muehle, name: 'gustav  GANS', roesterei: 'öl mühle' };
	expect(doppelte(gleiche)).toEqual([gustav]);
	expect(doppelte({ ...muehle, roesterei: null })).toEqual([gustav]);
	const andere = anlegen({ ...muehle, roesterei: 'Halbmond' });
	const hellere = anlegen({ ...muehle, roestgrad: 'hell' });

	const ohneRoesterei = anlegen({ ...muehle, roesterei: null }, { trotzdem: true });
	expect(doppelte(gleiche)).toEqual([gustav, ohneRoesterei]);
	expect(doppelte({ ...muehle, roesterei: null })).toEqual([ohneRoesterei, andere, gustav]);
	expect(anlegen(gleiche, { trotzdem: true })).toBeGreaterThan(ohneRoesterei);

	const kiruna = anlegen({ name: 'Kiruna', roestgrad: 'hell', roesterei: 'Fjordlabor' });
	expect(doppelte({ name: 'Kiruna', roestgrad: 'hell' }, kiruna)).toEqual([]);
	expect(doppelte({ ...gleiche, region: 'Sidamo' }, gustav)).toEqual([]);
	expect(doppelte({ ...muehle, roestgrad: 'hell', name: 'Gustav' }, hellere)).toEqual([]);
	expect(doppelte({ ...muehle, roesterei: 'Halbmond', region: 'Sidamo' }, andere)).toEqual([]);
	expect(doppelte({ ...muehle, roesterei: 'Halbmond' }, hellere)).toEqual([andere, ohneRoesterei]);
	expect(anlegen({ ...muehle, roesterei: 'Halbmond' }, { id: hellere, trotzdem: true })).toBe(
		hellere
	);
});

test('eine Korrektur ersetzt alle Angaben, aber weder Packungen noch Rezepte', () => {
	const { bohneId, packungId } = neueBohne(ALLES, { quelle: 'claude' });
	packungOeffnen({ packungId, jetzt: JETZT });
	const packungen = zeilen('packung');
	const erste = erstesRezept('G', bohneId, 'milchgetraenk').beste;
	neueBeste(erste.id, { ...erste, dosis: 20, abstand: 1 });
	erstesRezept('H', bohneId, 'milchgetraenk');
	const rezepte = () =>
		[
			['G', 'milchgetraenk'],
			['H', 'milchgetraenk']
		].map(([kuerzel = '', getraenk]) => [
			rezeptLesen(kuerzel, bohneId, getraenk as Getraenk),
			rezeptversionen({ kuerzel, bohneId, getraenk: getraenk as Getraenk })
		]);
	const vorher = rezepte();

	const korrigiert = { name: 'Doppelpass 2', roestgrad: 'dunkel' } as const;
	expect(speichern({ id: bohneId, angaben: korrigiert, quelle: 'app', jetzt: spaeter() })).toEqual({
		ergebnis: 'gespeichert',
		bohneId
	});
	expect(bohne(bohneId)).toEqual({
		...korrigiert,
		...OHNE_ANGABEN,
		pastellfarbe: 'minze',
		quelle: 'claude',
		angelegtAm: JETZT,
		hatShots: false
	});
	speichern({
		id: bohneId,
		angaben: { ...ALLES, roestgrad: 'dunkel' },
		quelle: 'app',
		jetzt: JETZT
	});
	expect(bohne(bohneId)).toMatchObject({ ...ALLES, roestgrad: 'dunkel' });
	expect(zeilen('packung')).toEqual(packungen);
	expect(rezepte()).toEqual(vorher);

	expect(erstesRezept('G', bohneId, 'espresso').beste).toMatchObject({
		temperatur: 90,
		verhaeltnis: 2,
		druckverlauf: { vorbruehen: null }
	});
	expect(() => anlegen(NORDLICHT, { id: 99 })).toThrow('99');
});

test('das Regal nennt den Zustand jeder Bohne, und vorn steht, was zuletzt hineinkam', () => {
	const nummer = (name: string, minuten: number) =>
		neueBohne({ ...NORDLICHT, name }, { jetzt: nach(minuten * MINUTE) });
	const oeffnen = (packungId: number, minuten: number) =>
		packungOeffnen({ packungId, jetzt: nach(minuten * MINUTE) });
	const leeren = (packungId: number, minuten: number) =>
		packungLeer({ packungId, jetzt: nach(minuten * MINUTE) });
	const nachkaufen = (bohneId: number, minuten: number) =>
		packungSpeichern({ bohneId, jetzt: nach(minuten * MINUTE) });

	const spaetOffen = nummer('Spät offen', 0);
	const frueherOffen = nummer('Früher offen', 1);
	const nachgekauft = nummer('Nachgekauft', 2);
	const imSchrank = nummer('Im Schrank', 3);
	const gleichzeitig = nummer('Gleichzeitig', 3);
	const zuletztLeer = nummer('Zuletzt leer', 4);
	const frueherLeer = nummer('Früher leer', 5);

	oeffnen(frueherOffen.packungId, 20);
	nachkaufen(frueherOffen.bohneId, 50);
	oeffnen(spaetOffen.packungId, 21);
	oeffnen(nachgekauft.packungId, 22);
	expect(() => leeren(nachkaufen(nachgekauft.bohneId, 30), 31)).toThrow('noch zu');
	leeren(nachgekauft.packungId, 40);
	oeffnen(zuletztLeer.packungId, 23);
	oeffnen(frueherLeer.packungId, 24);
	leeren(frueherLeer.packungId, 41);
	leeren(zuletztLeer.packungId, 42);
	leeren(frueherLeer.packungId, 60);

	const fach = (zustand: string) =>
		suchen()
			.filter((eine) => eine.zustand === zustand)
			.map((eine) => [eine.name, eine.imSchrank]);
	expect(fach('offen')).toEqual([
		['Spät offen', 0],
		['Früher offen', 1]
	]);
	expect(fach('im-schrank')).toEqual([
		['Nachgekauft', 1],
		['Gleichzeitig', 1],
		['Im Schrank', 1]
	]);
	expect(gleichzeitig.bohneId).toBeGreaterThan(imSchrank.bohneId);
	expect(fach('getrunken')).toEqual([
		['Zuletzt leer', 0],
		['Früher leer', 0]
	]);
});

test('Regal und Karte zeigen dieselbe Packung und die fertigen Mahlgrade beider Personen', () => {
	const { bohneId, packungId } = neueBohne(ALLES, { quelle: 'claude', roestdatum: '2026-12-01' });
	const nachkaufen = (roestdatum: string, jetzt: Date) =>
		packungSpeichern({ bohneId, roestdatum, jetzt });
	const erwarten = (
		zustand: string,
		roestdatum: string,
		geoeffnetAm: Date | null,
		packungen: { offene?: number; naechste?: number; imSchrank?: number } = {}
	) => {
		const { offene = null, naechste = null, imSchrank = 0 } = packungen;
		expect(karte(bohneId)).toMatchObject({
			zustand,
			roestdatum,
			geoeffnetAm,
			imSchrank,
			offenePackungId: offene,
			naechstePackungId: naechste
		});
		expect(suchen()).toContainEqual(karte(bohneId));
		expect(vorraetige()).toEqual(suchen().filter((eine) => eine.zustand !== 'getrunken'));
		return expect(karte(bohneId)?.mahlgrade);
	};
	const zwischendurch = anlegen(NORDLICHT, { jetzt: nach(MINUTE / 2) });

	const zweite = nachkaufen('2026-12-10', nach(MINUTE));
	const dritte = nachkaufen('2026-12-20', nach(-MINUTE));
	const vierte = nachkaufen('2026-12-15', JETZT);
	erwarten('im-schrank', '2026-12-20', null, { naechste: dritte, imSchrank: 4 }).toEqual([]);
	expect(suchen().map(({ id }) => id)).toEqual([bohneId, zwischendurch]);

	packungOeffnen({ packungId, jetzt: JETZT });
	const offen = { offene: packungId, naechste: dritte, imSchrank: 3 };
	rezeptAn('H', bohneId, { getraenk: 'espresso', abstand: -0.5 });
	rezeptAn('G', bohneId, { getraenk: 'espresso' });
	const milchgetraenk = rezeptAn('G', bohneId, { abstand: 1 });
	erwarten('offen', '2026-12-01', JETZT, offen).toEqual([]);
	milchgetraenk.eintragen(21.5);
	erwarten('offen', '2026-12-01', JETZT, offen).toEqual([
		{ kuerzel: 'G', name: 'Giang', getraenk: 'milchgetraenk', mahlgrad: 21.5 },
		{ kuerzel: 'G', name: 'Giang', getraenk: 'espresso', mahlgrad: 20.5 },
		{ kuerzel: 'H', name: 'Helena', getraenk: 'espresso', mahlgrad: 20 }
	]);
	expect(karte(bohneId)).toEqual({
		...ALLES,
		id: bohneId,
		quelle: 'claude',
		zustand: 'offen',
		imSchrank: 3,
		roestdatum: '2026-12-01',
		geoeffnetAm: JETZT,
		offenePackungId: packungId,
		naechstePackungId: dritte,
		bildVom: null,
		mahlgrade: karte(bohneId)?.mahlgrade
	});

	const leeren = (leere: number, minuten: number) => {
		packungOeffnen({ packungId: leere, jetzt: nach(MINUTE) });
		packungLeer({ packungId: leere, jetzt: nach(minuten * MINUTE) });
	};
	leeren(packungId, 5);
	erwarten('im-schrank', '2026-12-20', null, { naechste: dritte, imSchrank: 3 }).toEqual([]);
	leeren(dritte, 7);
	erwarten('im-schrank', '2026-12-15', null, { naechste: vierte, imSchrank: 2 }).toEqual([]);
	leeren(zweite, 9);
	leeren(vierte, 8);
	erwarten('getrunken', '2026-12-10', nach(MINUTE)).toEqual([]);

	expect(karte(99)).toBeNull();
});

const flaeche = (width: number, height: number, background = '#d33') =>
	sharp({ create: { width, height, channels: 4, background } });

test('das Album zählt jedes Land, aus dem eine Bohne im Katalog steht, und weitere kommen dazu', () => {
	const gesammelte = () =>
		album().flatMap(({ land, bohnen }) =>
			bohnen.length > 0 ? [`${land}: ${bohnen.map(({ name }) => name).join(', ')}`] : []
		);
	const erdteile = Object.groupBy(album(), ({ erdteil }) => erdteil ?? 'keiner');
	expect(Object.entries(erdteile).map(([erdteil, plaetze]) => [erdteil, plaetze?.length])).toEqual([
		['Amerika', 13],
		['Afrika', 7],
		['Asien und Pazifik', 6]
	]);
	expect(album().filter(({ umriss }) => !umriss?.startsWith('M'))).toEqual([]);
	expect(gesammelte()).toEqual([]);

	const kaufen = (name: string, herkunft: string[]) =>
		neueBohne({ ...NORDLICHT, name, herkunft }, { jetzt: spaeter() });
	const leere = kaufen('Leere', ['BR', 'JM']);
	const mischung = kaufen('Mischung', ['KE', 'BR']);
	packungOeffnen({ packungId: leere.packungId, jetzt: spaeter() });
	packungOeffnen({
		packungId: mischung.packungId,
		andere: [{ packungId: leere.packungId, istLeer: false }],
		jetzt: spaeter()
	});
	const imSchrank = kaufen('Im Schrank', ['BR']);
	packungLeer({ packungId: leere.packungId, jetzt: spaeter() });
	kaufen('Ohne Herkunft', []);
	const hawaii = kaufen('Hawaii', ['US']);
	kaufen('Vulkan', ['RE']);

	expect(gesammelte()).toEqual([
		'JM: Leere',
		'BR: Mischung, Im Schrank, Leere',
		'KE: Mischung',
		'RE: Vulkan',
		'US: Hawaii'
	]);
	expect(album().slice(26)).toEqual([
		{
			land: 'RE',
			erdteil: null,
			umriss: null,
			bohnen: [expect.objectContaining({ name: 'Vulkan' })]
		},
		{
			land: 'US',
			erdteil: null,
			umriss: expect.stringMatching(/^M/),
			bohnen: [karte(hawaii.bohneId)]
		}
	]);

	for (const { bohneId } of [mischung, imSchrank, hawaii]) loeschen({ bohneId });
	expect(gesammelte()).toEqual(['JM: Leere', 'BR: Leere', 'RE: Vulkan']);
	expect(album()).toHaveLength(27);
});

test('auf der Weltkarte hat jede Herkunft einen Ort, und Bohnen ohne Herkunft sind Treibgut', () => {
	const orte = () => weltkarte().orte;
	const mitBohnen = () =>
		orte().flatMap(({ land, bohnen }) =>
			bohnen.length > 0 ? [`${land}: ${bohnen.map(({ name }) => name).join(', ')}`] : []
		);
	const stelle = { x: expect.any(Number), y: expect.any(Number) };
	const flaeche = expect.stringMatching(/^M/);

	expect(orte()).toHaveLength(26);
	for (const ort of orte()) expect(ort).toMatchObject({ flaeche, stelle, bohnen: [] });
	expect(weltkarte().treibgut).toEqual([]);

	const kaufen = (name: string, herkunft: string[]) =>
		neueBohne({ ...NORDLICHT, name, herkunft }, { jetzt: spaeter() });
	const offene = kaufen('Offene ohne Herkunft', []);
	packungOeffnen({ packungId: offene.packungId, jetzt: spaeter() });
	kaufen('Ohne Herkunft im Schrank', []);
	kaufen('Mischung', ['BR', 'ET']);
	kaufen('Hawaii', ['US']);
	kaufen('Merlion', ['SG']);
	kaufen('Vulkan', ['RE']);

	expect(mitBohnen()).toEqual([
		'BR: Mischung',
		'ET: Mischung',
		'RE: Vulkan',
		'SG: Merlion',
		'US: Hawaii'
	]);
	expect(orte().slice(26)).toMatchObject([
		{ land: 'RE', flaeche: null, stelle },
		{ land: 'SG', flaeche: null, stelle },
		{ land: 'US', flaeche, stelle }
	]);
	expect(weltkarte().treibgut.map(({ name }) => name)).toEqual([
		'Offene ohne Herkunft',
		'Ohne Herkunft im Schrank'
	]);
});

test('jedes Land der Liste steht in der Weltkarte', () => {
	const herkunft = LAENDER.map(({ land }) => land);
	anlegen({ ...NORDLICHT, herkunft });

	const { orte } = weltkarte();
	expect(orte.map(({ land }) => land)).toEqual(herkunft);
	for (const { land, stelle, kasten } of orte) {
		const { links, oben, rechts, unten } = kasten;
		expect(rechts - links, land).toBeGreaterThan(0);
		expect(unten - oben, land).toBeGreaterThan(0);
		expect(stelle.x >= 0 && stelle.x <= 1000 && stelle.y >= 0 && stelle.y <= 480, land).toBe(true);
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
] as const)('„%s“ nennt in %s die Anbauregionen %j', (region, land, genannte) => {
	anlegen({ ...NORDLICHT, herkunft: [land], region });
	const { anbauregionen = [] } = weltkarte().orte.find((ort) => ort.land === land) ?? {};
	expect(anbauregionen.filter(({ istGenannt }) => istGenannt).map(({ name }) => name)).toEqual(
		genannte
	);
});

test('Kirschen hängen an den Anbauregionen, die eine Bohne nennt, und ohne Angabe an allen', () => {
	const anbauregionenIn = (gesuchtes: string) =>
		weltkarte().orte.find(({ land }) => land === gesuchtes)?.anbauregionen ?? [];
	const kirschenIn = (land: string) =>
		anbauregionenIn(land).flatMap(({ name, traegtKirschen }) => (traegtKirschen ? [name] : []));
	const kaufen = (herkunft: string[], region?: string) =>
		neueBohne({ ...NORDLICHT, name: `${herkunft.join()} ${region}`, herkunft, region });
	expect(kirschenIn('KE')).toEqual([]);

	kaufen(['KE'], 'Meru');
	kaufen(['KE'], 'Kiambu');
	expect(kirschenIn('KE')).toEqual(['Kiambu', 'Meru']);
	kaufen(['KE']);
	expect(kirschenIn('KE')).toEqual(expect.arrayContaining(['Kiambu', 'Meru', 'Nyeri', 'Embu']));

	kaufen(['BR', 'ET'], 'Chapada Diamantina und Guji');
	expect(kirschenIn('BR')).toEqual(['Chapada Diamantina']);
	expect(kirschenIn('ET')).toEqual(['Guji']);
	kaufen(['BR']);
	expect(anbauregionenIn('BR')[0]).toEqual({
		name: 'Chapada Diamantina',
		stelle: { x: expect.any(Number), y: expect.any(Number) },
		istGenannt: true,
		traegtKirschen: true
	});
	expect(kirschenIn('BR')).toHaveLength(anbauregionenIn('BR').length);
	expect(kirschenIn('CO')).toEqual([]);
});

test('eine Großregion ist kein Platz im Album, sondern ein Floß auf der Weltkarte', () => {
	const kaufen = (name: string, herkunft: string[]) =>
		neueBohne({ ...NORDLICHT, name, herkunft }, { jetzt: spaeter() });
	const brasilien = kaufen('Brasilien', ['BR']);
	const vorher = { album: album(), stand: kartenstand(brasilien.bohneId), karte: weltkarte() };
	expect(vorher.karte.floesse).toEqual([]);

	const offene = kaufen('Offene', ['afrika', 'mittelamerika']);
	packungOeffnen({ packungId: offene.packungId, jetzt: spaeter() });
	const weitere = kaufen('Weitere', ['afrika']);

	expect(album()).toEqual(vorher.album);
	for (const { bohneId } of [offene, weitere]) {
		expect(kartenstand(bohneId)).toEqual({
			bohne: karte(bohneId),
			laender: [],
			gesammelte: vorher.stand.gesammelte
		});
	}
	expect(weltkarte()).toMatchObject({ orte: vorher.karte.orte, treibgut: [] });
	const floss = { erdteil: null, flaeche: null, stelle: { x: expect.any(Number) } };
	expect(weltkarte().floesse).toMatchObject([
		{ land: 'mittelamerika', ...floss, bohnen: [{ name: 'Offene' }] },
		{ land: 'afrika', ...floss, bohnen: [{ name: 'Offene' }, { name: 'Weitere' }] }
	]);

	const { bohneId: id } = weitere;
	neueBohne({ ...NORDLICHT, name: 'Weitere', herkunft: ['afrika', 'CU'] }, { id });
	expect(kartenstand(id)).toMatchObject({
		laender: [{ land: 'CU' }],
		gesammelte: ['BR', 'CU']
	});
});

const GROSSREGIONEN = ['mittelamerika', 'suedamerika', 'afrika', 'asien-pazifik'];

test('Postkarten haben die festen Kaffeeländer, neun weitere und die Großregionen, und jeder Text passt darauf', () => {
	const weitere = ['CU', 'DO', 'HT', 'VE', 'US', 'MW', 'ZM', 'PH', 'TH'];
	const ohneAnteile = [...GROSSREGIONEN, 'CU', 'EC'];
	const laender = [...album().map(({ land }) => land), ...weitere];
	expect(laender).toHaveLength(35);
	expect(Object.keys(postkarten).sort()).toEqual([...laender, ...GROSSREGIONEN].sort());
	expect(Object.keys(postkartenImAlbum).sort()).toEqual(laender.sort());

	const text = (hoechstens: number) => z.string().trim().min(1).max(hoechstens);
	const prozent = z.int().min(0).max(100);
	const stufe = z.int().min(0).max(3);
	const gueltige = z.strictObject({
		name: text(30),
		umriss: z.string().startsWith('M').nullable(),
		spruch: text(60),
		arten: z
			.strictObject({ arabica: prozent, robusta: prozent, andere: prozent.optional() })
			.refine(({ arabica, robusta, andere = 0 }) => arabica + robusta + andere === 100)
			.optional(),
		geschmack: z.strictObject({
			text: text(180),
			netz: z.strictObject({
				schokoladig: stufe,
				suesse: stufe,
				fruchtig: stufe,
				saeure: stufe,
				herb: stufe,
				koerper: stufe
			}),
			nurGrob: z.literal(true).optional()
		}),
		fundstuecke: z
			.array(
				z.strictObject({ ueberschrift: z.string().regex(/^\S+( \S+){1,4}$/), text: text(320) })
			)
			.min(3)
			.max(5)
			.refine((alle) => new Set(alle.map((eines) => eines.ueberschrift)).size === alle.length)
	});
	for (const gezeigte of [postkarten, postkartenImAlbum]) {
		const ungueltige = Object.entries(gezeigte).filter(
			([, postkarte]) => !gueltige.safeParse(postkarte).success
		);
		expect(ungueltige).toEqual([]);
		expect(JSON.stringify(gezeigte)).not.toMatch(/quelle|https?:/);
	}
	const ohne = Object.keys(postkarten).filter((kennung) => !postkarten[kennung]?.arten);
	expect(ohne.sort()).toEqual(ohneAnteile.sort());
	expect(postkarten.PH).toMatchObject({
		arten: { arabica: 22, robusta: 72, andere: 6 },
		geschmack: { netz: { schokoladig: 3, koerper: 2 } }
	});
});

const landeskunde: Record<string, { anbauregionen: { eintraege: { name: string }[] } }> = {
	...amerika,
	...afrika,
	...asienUndPazifik
};

test('jede Angabe der Landeskunde ist belegt', () => {
	const quellen = z.array(z.url({ protocol: /^https$/ })).min(1);
	const belegt = z.looseObject({ quellen });
	const angaben = z.looseObject({
		spruch: belegt,
		arten: belegt.optional(),
		geschmack: belegt,
		fundstuecke: z.array(belegt)
	});
	const land = angaben.extend({ anbauregionen: belegt });
	const grossregion = angaben.extend({
		anbauregionen: z.looseObject({ eintraege: z.array(z.never()) })
	});
	const unbelegte = Object.entries(landeskunde).filter(
		([kennung, eintrag]) =>
			!(GROSSREGIONEN.includes(kennung) ? grossregion : land).safeParse(eintrag).success
	);
	expect(unbelegte).toEqual([]);
});

test('jede Anbauregion hat einen belegten Punkt in ihrem Land und eine Lage auf der Weltkarte oder nennt andere, bei denen sie liegt', () => {
	const kaufen = (herkunft: string[]) => neueBohne({ ...NORDLICHT, name: 'Alle Länder', herkunft });
	kaufen(Object.keys(postkartenImAlbum));
	const orte = weltkarte().orte.filter(({ land }) => land in landeskunde);
	expect(orte).toHaveLength(35);

	const umrisse = umrisseLesen();
	const name = z.string();
	const auch = z.array(z.string().trim().min(1)).min(1).optional();
	const quelle = z.url({ protocol: /^https$/ });
	const mitPunkt = z.strictObject({
		name,
		punkt: z.tuple([z.number(), z.number()]),
		quelle,
		auch
	});
	const beiAnderen = z.strictObject({ name, bei: z.array(z.string()).min(1), auch });
	const auffaellige = orte.flatMap(({ land, anbauregionen }) => {
		const { eintraege } = landeskunde[land]?.anbauregionen ?? { eintraege: [] };
		const punkte = eintraege.flatMap((eintrag) => mitPunkt.safeParse(eintrag).data ?? []);
		const namen = punkte.map((eintrag) => eintrag.name);
		const falsche = eintraege.filter((eintrag) => {
			const { bei = [] } = beiAnderen.safeParse(eintrag).data ?? {};
			const istBelegt = namen.includes(eintrag.name) || bei.length > 0;
			return !istBelegt || !bei.every((andere) => namen.includes(andere));
		});
		const draussen = punkte.filter(
			({ punkt }) => !umrisse.get(land)?.some((umriss) => geoContains(umriss, punkt))
		);
		const ohneLage = namen.filter((einer) => !anbauregionen.some((ort) => ort.name === einer));
		return [...falsche, ...draussen, ...ohneLage].map((eintrag) => ({ land, eintrag }));
	});
	expect(auffaellige).toEqual([{ land: 'EC', eintrag: { name: 'Galápagos' } }]);
	for (const { land, anbauregionen } of orte) {
		expect(anbauregionen.length, land).toBeGreaterThan(0);
		expect(anbauregionen.length, land).toBeLessThanOrEqual(12);
		expect(Math.max(...anbauregionen.map((eine) => eine.name.length)), land).toBeLessThanOrEqual(
			30
		);
		expect(JSON.stringify(anbauregionen)).not.toMatch(/quelle|https?:|punkt/);
	}
});

function umrisseLesen() {
	const atlas = createRequire(import.meta.url).resolve('world-atlas/countries-50m.json');
	const welt: Parameters<typeof feature>[0] = JSON.parse(readFileSync(atlas, 'utf8'));
	const laender = welt.objects.countries && feature(welt, welt.objects.countries);
	if (laender?.type !== 'FeatureCollection') throw new Error('Natural Earth ist anders aufgebaut');
	return Map.groupBy(laender.features, ({ id }) =>
		id === undefined ? undefined : new Intl.Locale(`und-${id}`).region
	);
}

async function bereit(datei: Uint8Array) {
	const versuch = await bildVorbereiten(datei);
	if (versuch.ergebnis !== 'bereit') throw new Error(`Es kam ${versuch.ergebnis}`);
	return versuch.bild;
}

test('ein Bild wird klein, aufrecht und ohne Metadaten gespeichert und ersetzt nur das eigene', async () => {
	const bohneId = anlegen(NORDLICHT);
	const andere = anlegen({ ...NORDLICHT, name: 'Südlicht' });
	const speichernUndLesen = async (datei: Uint8Array, id = bohneId, jetzt = JETZT) => {
		expect(bildSpeichern({ bohneId: id, bild: await bereit(datei), jetzt })).toBe('gespeichert');
		const gespeichert = bild(id);
		if (!gespeichert) throw new Error('Das Bild fehlt');
		expect(gespeichert.medientyp).toBe('image/webp');
		expect(karte(id)?.bildVom).toEqual(gespeichert.geaendertAm);
		const { data, info } = await sharp(gespeichert.bild)
			.ensureAlpha()
			.raw()
			.toBuffer({ resolveWithObject: true });
		return {
			...(await sharp(gespeichert.bild).metadata()),
			geaendertAm: gespeichert.geaendertAm,
			farbeBei: (x: number, y: number) => [
				...data.subarray((y * info.width + x) * 4).subarray(0, 4)
			]
		};
	};
	expect(bild(bohneId)).toBeNull();

	const tuete = await flaeche(800, 1000).png().toBuffer();
	const freigestellt = await speichernUndLesen(
		await flaeche(1600, 2000, '#0000')
			.composite([{ input: tuete }])
			.png()
			.toBuffer(),
		andere
	);
	expect(freigestellt).toMatchObject({ format: 'webp', width: 800, height: 1000, hasAlpha: true });
	expect(freigestellt.farbeBei(400, 500)[3]).toBe(255);
	expect(freigestellt.farbeBei(20, 20)[3]).toBe(0);
	const bildDerAnderen = bild(andere);

	const links = await flaeche(30, 40, '#00f').png().toBuffer();
	const liegend = await flaeche(60, 40)
		.composite([{ input: links, left: 0, top: 0 }])
		.withExif({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '53/1 33/1 0/1' } })
		.withMetadata({ orientation: 6 })
		.jpeg()
		.toBuffer();
	expect(await sharp(liegend).metadata()).toMatchObject({ orientation: 6, width: 60 });
	expect(liegend.includes('Exif')).toBe(true);
	const aufrecht = await speichernUndLesen(liegend);
	expect(aufrecht).toMatchObject({ format: 'webp', width: 40, height: 60, geaendertAm: JETZT });
	const [rot = 0, , blau = 0] = aufrecht.farbeBei(20, 8);
	expect(blau).toBeGreaterThan(rot);
	const { exif, icc, iptc, xmp, orientation } = aufrecht;
	expect([exif, icc, iptc, xmp, orientation]).toEqual(Array(5).fill(undefined));

	const klein = await flaeche(20, 10).webp().toBuffer();
	const zweites = await speichernUndLesen(klein);
	expect(zweites).toMatchObject({ width: 20, height: 10, geaendertAm: nach(1) });
	expect((await speichernUndLesen(klein, bohneId, nach(-STUNDE))).geaendertAm).toEqual(nach(2));
	expect(bild(andere)).toEqual(bildDerAnderen);
});

test('was kein Bild oder zu groß ist, wird abgelehnt, und ohne Bohne bleibt nichts liegen', async () => {
	const jpeg = await flaeche(400, 400).jpeg().toBuffer();
	const svg =
		'<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9"/></svg>';
	const keineBilder = {
		SVG: Buffer.from(svg),
		HTML: Buffer.from('<!doctype html><script>alert(1)</script>'),
		GIF: Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64'),
		'leere Datei': Buffer.alloc(0),
		'halbes JPEG': jpeg.subarray(0, jpeg.length / 2)
	};
	for (const [art, datei] of Object.entries(keineBilder)) {
		expect(await bildVorbereiten(datei), art).toEqual({ ergebnis: 'kein-bild' });
	}

	const aufgefuellt = (bytes: number) => Buffer.concat([jpeg, Buffer.alloc(bytes - jpeg.length)]);
	const megabyte = 1024 * 1024;
	const zuGross = { ergebnis: 'zu-gross' };
	expect(await bildVorbereiten(aufgefuellt(15 * megabyte + 1))).toEqual(zuGross);
	expect(await bildVorbereiten(await flaeche(10_000, 5001).png().toBuffer())).toEqual(zuGross);
	await bereit(aufgefuellt(15 * megabyte));
	await bereit(await flaeche(10_000, 5000).png().toBuffer());

	const bohneId = anlegen(NORDLICHT);
	const vorbereitet = await bereit(jpeg);
	loeschen({ bohneId });
	expect(bildSpeichern({ bohneId, bild: vorbereitet, jetzt: JETZT })).toBe('gibt-es-nicht');
	expect(alleZeilen().bohne_bild).toEqual([]);
});

function alleZeilen(): Record<string, unknown[]> {
	const tabellen = datenbank()
		.prepare("SELECT name FROM sqlite_schema WHERE type = 'table' AND name NOT GLOB 'sqlite_*'")
		.pluck()
		.all();
	return Object.fromEntries(
		tabellen.map((tabelle) => [
			String(tabelle),
			datenbank()
				.prepare(`SELECT * FROM ${String(tabelle)}`)
				.all()
		])
	);
}

function gefuellteBohne(name: string, fellowKuerzel: string) {
	const { bohneId, packungId } = neueBohne({ ...NORDLICHT, name, herkunft: ['KE', 'BR'] });
	packungSpeichern({ bohneId, jetzt: JETZT });
	packungOeffnen({ packungId, jetzt: JETZT });
	const { beste } = erstesRezept('G', bohneId, 'milchgetraenk');
	const rezeptversionId = neueBeste(beste.id, { ...beste, dosis: 20, abstand: 1 });
	erstesRezept('H', bohneId, 'milchgetraenk');
	mahlgradEintragen({
		rezeptversionId,
		packungId,
		vorschlagId: null,
		kuerzel: 'G',
		mahlgrad: 21,
		quelle: 'app',
		jetzt: JETZT
	});
	startvorschlagAnlegen(bohneId, 'espresso', beste, 'Mehr Süße');
	datenbank()
		.prepare(`INSERT INTO bohne_bild VALUES (?, x'00', 'image/webp', ?)`)
		.run(bohneId, JETZT.toISOString());
	mitrueckenVorschlagen({ bohneId, striche: 1, begruendung: 'Gealtert', jetzt: JETZT });
	milchprofilAnlegen({
		kuerzel: fellowKuerzel,
		fellowId: `fellow-${bohneId}`,
		rezeptversionId,
		jetzt: JETZT
	});
	return { bohneId, packungId, rezeptversionId };
}

const shotZu = (bezug: { rezeptversionId: number; packungId: number }, zeitpunkt = JETZT) =>
	shotEintragen({
		...VON_HAND,
		id: 'shot-1',
		rezeptversionId: bezug.rezeptversionId,
		packungId: bezug.packungId,
		bestellungId: null,
		zeitpunkt,
		jetzt: JETZT
	});

test('Löschen nimmt alles einer Bohne ohne Shot mit und lässt jede andere Zeile stehen', () => {
	gefuellteBohne('Bleibt', 'G');
	const [bestellung] = ueberblick(JETZT).flatMap(({ bestellungen }) =>
		bestellungen.filter(({ zustand }) => zustand === 'aktiv')
	);
	bestellungBeenden({ bestellungId: bestellung?.id ?? 0, jetzt: JETZT });
	const vorher = alleZeilen();
	expect(vorher).toMatchObject({
		bestellung: [{ zustand: 'nachtragen' }, { zustand: 'gab-keinen' }],
		mahlgrad_vorschlag: [{ zustand: 'offen' }]
	});

	const alte = gefuellteBohne('Vertippt', 'H');
	const zustaende = 'SELECT zustand FROM bestellung WHERE packung_id = ? ORDER BY id';
	expect(datenbank().prepare(zustaende).pluck().all(alte.packungId)).toEqual([
		'nachtragen',
		'aktiv'
	]);
	const profil = alleZeilen().fellow_profil?.find(
		(zeile) =>
			z.object({ fellow_id: z.string() }).parse(zeile).fellow_id === `fellow-${alte.bohneId}`
	);
	const hoechste = () =>
		['bohne', 'packung', 'rezeptversion', 'bestellung'].map((tabelle) =>
			Number(datenbank().prepare(`SELECT max(id) FROM ${tabelle}`).pluck().get())
		);
	const alteKennungen = hoechste();

	expect(loeschen({ bohneId: alte.bohneId })).toBe('geloescht');
	expect(alleZeilen()).toEqual({
		...vorher,
		fellow_profil: [...(vorher.fellow_profil ?? []), { ...Object(profil), rezeptversion_id: null }]
	});

	const neue = neueBohne({ ...NORDLICHT, name: 'Danach' });
	packungOeffnen({ packungId: neue.packungId, jetzt: JETZT });
	erstesRezept('G', neue.bohneId, 'milchgetraenk');
	hoechste().forEach((kennung, i) => expect(kennung).toBeGreaterThan(alteKennungen[i] ?? 0));
	expect(() => shotZu(alte)).toThrow('gibt es nicht');
	expect(() => loeschen({ bohneId: alte.bohneId })).toThrow('gibt es nicht');
});

test.for<[string, () => void, Date?]>([
	['einem gültigen Shot', () => {}],
	['einem verunglückten Shot', () => verunglueckt('shot-1')],
	['einem Eintrag „Kein Shot“', () => shotAendern({ id: 'shot-1', keinShot: true })],
	['einem Shot nur für den Verlauf', () => {}, nach(-49 * STUNDE)]
])('mit %s bleibt die Bohne samt allem stehen', ([, aendern, zeitpunkt]) => {
	const gefuellt = gefuellteBohne('Getrunken', 'G');
	shotZu(gefuellt, zeitpunkt);
	aendern();
	const vorher = alleZeilen();
	expect(vorher.shot).toHaveLength(1);

	expect(loeschen({ bohneId: gefuellt.bohneId })).toBe('hat-shots');
	expect(packungenLoeschen({ bohneId: gefuellt.bohneId })).toBe('hat-shots');
	expect(alleZeilen()).toEqual(vorher);
	expect(bohne(gefuellt.bohneId)?.hatShots).toBe(true);
});
