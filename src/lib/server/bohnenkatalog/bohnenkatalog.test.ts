import { afterEach, beforeEach, expect, test } from 'vite-plus/test';
import { datenbank, datenbankStarten } from '../datenbank';
import {
	erstesRezept,
	JETZT,
	MINUTE,
	nach,
	neueBeste,
	rezeptLesen,
	spaeter,
	startvorschlagAnlegen,
	STUNDE,
	verunglueckt,
	VON_HAND
} from '../rezeptbuch/vorbereitung';
import {
	mahlgradEintragen,
	packungenLoeschen,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezeptversionen,
	shotAendern,
	shotEintragen,
	type Getraenk
} from '../rezeptbuch';
import { bohne, loeschen, speichern, suchen } from './index';

beforeEach(() => datenbankStarten(':memory:'));
afterEach(() => datenbank().close());

type Eingabe = Parameters<typeof speichern>[0];

const NORDLICHT: Eingabe['angaben'] = { name: 'Nordlicht', roestgrad: 'mittel' };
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
		roesterei: null,
		arabicaAnteil: null,
		entkoffeiniert: false,
		herkunft: [],
		geschmackswoerter: [],
		shoplink: null,
		pastellfarbe: 'himmel',
		aufbereitung: null,
		region: null,
		varietaet: null,
		anbauhoehe: null,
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

test('mit der Bohne entsteht eine Packung im Schrank, oder es entsteht keine von beiden', () => {
	const { bohneId, packungId } = neueBohne(NORDLICHT, { roestdatum: '2026-12-01' });
	expect(suchen()).toEqual([
		{
			id: bohneId,
			...NORDLICHT,
			roesterei: null,
			geschmackswoerter: [],
			herkunft: [],
			pastellfarbe: 'himmel',
			zustand: 'im-schrank',
			imSchrank: 1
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
	const erste = erstesRezept('G', bohneId, 'latte').beste;
	neueBeste(erste.id, { ...erste, dosis: 20, abstand: 1 });
	erstesRezept('H', bohneId, 'flat-white');
	const rezepte = () =>
		[
			['G', 'latte'],
			['H', 'flat-white']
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
		roesterei: null,
		arabicaAnteil: null,
		entkoffeiniert: false,
		herkunft: [],
		geschmackswoerter: [],
		shoplink: null,
		pastellfarbe: 'minze',
		aufbereitung: null,
		region: null,
		varietaet: null,
		anbauhoehe: null,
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
	const { beste } = erstesRezept('G', bohneId, 'latte');
	const rezeptversionId = neueBeste(beste.id, { ...beste, dosis: 20, abstand: 1 });
	erstesRezept('H', bohneId, 'latte');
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
	const am = JETZT.toISOString();
	const eintragen = (befehl: string, ...werte: (string | number)[]) =>
		datenbank()
			.prepare(befehl)
			.run(...werte);
	eintragen(`INSERT INTO bohne_bild VALUES (?, x'00', 'image/webp', ?)`, bohneId, am);
	eintragen(
		`INSERT INTO mahlgrad_vorschlag (packung_id, striche, herkunft, begruendung, zustand, angelegt_am)
		VALUES (?, 1, 'app', 'zu-schnell', 'offen', ?)`,
		packungId,
		am
	);
	const fellowProfil = {
		person_id: fellowKuerzel === 'G' ? 1 : 2,
		getraenk: 'latte',
		fellow_id: `fellow-${bohneId}`,
		rezeptversion_id: rezeptversionId,
		angetippt_am: am
	};
	eintragen('INSERT INTO fellow_profil VALUES (?, ?, ?, ?, ?)', ...Object.values(fellowProfil));
	return { bohneId, packungId, rezeptversionId, fellowProfil };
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
	datenbank().exec("UPDATE bestellung SET zustand = 'nachtragen'");
	const vorher = alleZeilen();
	expect(vorher.bestellung).toHaveLength(2);

	const alte = gefuellteBohne('Vertippt', 'H');
	const zustaende = 'SELECT zustand FROM bestellung WHERE packung_id = ? ORDER BY id';
	expect(datenbank().prepare(zustaende).pluck().all(alte.packungId)).toEqual([
		'nachtragen',
		'aktiv'
	]);
	const hoechste = () =>
		['bohne', 'packung', 'rezeptversion', 'bestellung'].map((tabelle) =>
			Number(datenbank().prepare(`SELECT max(id) FROM ${tabelle}`).pluck().get())
		);
	const alteKennungen = hoechste();

	expect(loeschen({ bohneId: alte.bohneId })).toBe('geloescht');
	expect(alleZeilen()).toEqual({
		...vorher,
		fellow_profil: [
			...(vorher.fellow_profil ?? []),
			{ ...alte.fellowProfil, rezeptversion_id: null }
		]
	});

	const neue = neueBohne({ ...NORDLICHT, name: 'Danach' });
	packungOeffnen({ packungId: neue.packungId, jetzt: JETZT });
	erstesRezept('G', neue.bohneId, 'latte');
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
