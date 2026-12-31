import { STUNDE } from '#lib/dauer.ts';
import type Database from 'better-sqlite3';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { onTestFinished } from 'vite-plus/test';
import { datenbank, datenbankStarten } from './index';
import { migrationenImRepo } from './migrationen';
import { datenbankOeffnen } from './oeffnen';

export const datenbankSchliessen = () => void datenbank().close();
export const inhaltInBase64 = () => datenbank().serialize().toString('base64');
export const nurLesen = (an: boolean) =>
	void datenbank().pragma(`query_only = ${an ? 'ON' : 'OFF'}`);

export const bisStand = (stand: number) =>
	migrationenImRepo.filter(({ datei }) => parseInt(datei) <= stand);

export type Zeile = Record<string, string | number | null>;

export const AM = '2026-12-24T08:12:00.000Z';
const WERTE = { dosis: 18, verhaeltnis: 2, temperatur: 93.5, druckverlauf: '{}' };

export const GUELTIGE_ZEILEN: Record<string, Zeile> = {
	person: { id: 3, name: 'Gast', kuerzel: 'X', figur: 'tasse' },
	bohne: {
		id: 1,
		name: 'Sidamo',
		roestgrad: 'hell',
		entkoffeiniert: 0,
		geschmackswoerter: '[]',
		pastellfarbe: 'rosa',
		quelle: 'app',
		angelegt_am: AM
	},
	bohne_land: { bohne_id: 1, land: 'ET' },
	startvorschlag: { bohne_id: 1, art: 'milch', ...WERTE, begruendung: 'hell', angelegt_am: AM },
	packung: { id: 1, bohne_id: 1, angelegt_am: AM, geoeffnet_am: AM },
	rezept: {
		id: 1,
		person_id: 1,
		bohne_id: 1,
		getraenk: 'espresso',
		herkunft: 'app',
		angelegt_am: AM
	},
	rezeptversion: {
		id: 1,
		rezept_id: 1,
		nummer: 1,
		...WERTE,
		mahlgrad_abstand: 0.5,
		herkunft: 'start',
		angelegt_am: AM
	},
	bestellung: {
		id: 1,
		person_id: 1,
		rezeptversion_id: 1,
		packung_id: 1,
		angetippt_am: AM,
		zustand: 'aktiv'
	},
	shot: {
		id: 'a',
		rezeptversion_id: 1,
		packung_id: 1,
		bestellung_id: 1,
		zeitpunkt: AM,
		mahlgrad: 20.5,
		dosis: 18,
		werte_von: 'waage',
		verunglueckt: 0,
		kein_shot: 0,
		nur_verlauf: 0,
		quelle: 'app'
	},
	kurve: { shot_id: 'a', punkte: '[]' },
	duell: { id: 1, shot_id: 'a', vergleichs_shot_id: 'a', zaehlt: 1, zaehlt_doch: 0, quelle: 'app' },
	mahlgrad_aenderung: {
		id: 1,
		packung_id: 1,
		auf: 20,
		quelle: 'app',
		grund: 'erster',
		geaendert_am: AM
	},
	mahlgrad_vorschlag: {
		id: 1,
		packung_id: 1,
		striche: -0.5,
		herkunft: 'app',
		begruendung: 'zu schnell',
		zustand: 'offen',
		angelegt_am: AM
	},
	beste_wechsel: { id: 1, rezeptversion_id: 1, grund: 'start', gewechselt_am: AM },
	uebliche_laufzeit: { id: 1, shot_id: 'a', grund: 'erster', gesetzt_am: AM },
	fellow_profil: { person_id: 1, getraenk: 'espresso', fellow_id: 'f1', angetippt_am: AM },
	zeugnis: {
		person_id: 1,
		packung_id: 1,
		spaeter_gesagt: 0,
		wird_gefragt: 1,
		quelle: 'app',
		geaendert_am: AM
	},
	steckbrief: {
		person_id: 1,
		ueberschrift: 'Fruchtig',
		text: 'Mag es hell',
		zahl_der_bohnen: 1,
		geschrieben_am: AM
	}
};

export function eintragenIn(db: Database.Database) {
	return (tabelle: string, anders: Zeile = {}, befehl = 'INSERT') => {
		const zeile = { ...GUELTIGE_ZEILEN[tabelle], ...anders };
		const spalten = Object.keys(zeile);
		const namen = spalten.join(', ');
		const werte = spalten.map((spalte) => `@${spalte}`).join(', ');
		return db.prepare(`${befehl} INTO ${tabelle} (${namen}) VALUES (${werte})`).run(zeile);
	};
}

const DRUCK = JSON.stringify({
	vorbruehen: null,
	stufen: [{ druck: 9, dauer: 25 }],
	abfall: null
});
const PERSONEN = { G: 1, H: 2 };

interface Alterrezept {
	id: number;
	kuerzel: keyof typeof PERSONEN;
	getraenk: string;
	bohneId?: number;
}

export function alterStand(db: Database.Database, jetzt: Date) {
	const eintragen = eintragenIn(db);
	const vor = (stunden: number) => new Date(jetzt.getTime() - stunden * STUNDE).toISOString();

	const bohne = (id: number) => {
		eintragen('bohne', { id, name: `Bohne ${id}`, roestgrad: 'mittel' });
		eintragen('packung', {
			id,
			bohne_id: id,
			geoeffnet_am: vor(240),
			eingemahlen_am: vor(239),
			eingemahlen_grund: 'passt-so'
		});
		eintragen('mahlgrad_aenderung', { id, packung_id: id, geaendert_am: vor(240) });
	};
	const version = (id: number, anders: Zeile = {}) => {
		const nummer = id % 10;
		eintragen('rezeptversion', {
			id,
			rezept_id: Math.floor(id / 10),
			nummer,
			vorgaenger_id: nummer === 1 ? null : id - 1,
			druckverlauf: DRUCK,
			mahlgrad_abstand: 0,
			herkunft: 'tipp',
			angelegt_am: vor(230),
			...anders
		});
	};
	const rezept = ({ id, kuerzel, getraenk, bohneId = 1 }: Alterrezept) => {
		const herkunft = 'tabelle';
		eintragen('rezept', {
			id,
			person_id: PERSONEN[kuerzel],
			bohne_id: bohneId,
			getraenk,
			herkunft,
			angelegt_am: vor(230)
		});
		version(id * 10 + 1, { herkunft });
		eintragen('beste_wechsel', { id, rezeptversion_id: id * 10 + 1, gewechselt_am: vor(230) });
	};
	const shot = (id: string, rezeptversionId: number, stunden: number, anders: Zeile = {}) => {
		eintragen('shot', {
			id,
			rezeptversion_id: rezeptversionId,
			bestellung_id: null,
			zeitpunkt: vor(stunden),
			mahlgrad: 20,
			ertrag: 36,
			laufzeit: 12,
			...anders
		});
	};
	const bestellung = (id: number, rezeptversionId: number, stunden: number, zustand: string) => {
		eintragen('bestellung', {
			id,
			rezeptversion_id: rezeptversionId,
			angetippt_am: vor(stunden),
			zustand
		});
	};
	const profil = (
		kuerzel: keyof typeof PERSONEN,
		getraenk: string,
		rezeptversionId: number | null,
		stunden = 20
	) => {
		eintragen('fellow_profil', {
			person_id: PERSONEN[kuerzel],
			getraenk,
			fellow_id: `${kuerzel}-${getraenk}`,
			rezeptversion_id: rezeptversionId,
			angetippt_am: vor(stunden)
		});
	};
	return { eintragen, vor, bohne, version, rezept, shot, bestellung, profil };
}

export function vierGetraenkeAnlegen(stand: ReturnType<typeof alterStand>): void {
	const { eintragen, vor } = stand;
	stand.bohne(1);
	stand.bohne(2);
	for (const [stelle, getraenk] of ['flat-white', 'cappuccino', 'latte', 'espresso'].entries()) {
		stand.rezept({ id: stelle + 1, kuerzel: 'G', getraenk });
	}
	for (const [stelle, getraenk] of ['cappuccino', 'latte', 'espresso'].entries()) {
		stand.rezept({ id: stelle + 5, kuerzel: 'H', getraenk });
	}
	stand.rezept({ id: 8, kuerzel: 'G', getraenk: 'flat-white', bohneId: 2 });
	stand.rezept({ id: 9, kuerzel: 'G', getraenk: 'latte', bohneId: 2 });
	stand.version(12, { temperatur: 91.5, angelegt_am: vor(100) });
	stand.version(22, {
		herkunft: 'von-hand',
		dosis: 18.5,
		mahlgrad_abstand: -0.5,
		angelegt_am: vor(160)
	});
	stand.version(52, { temperatur: 91.5, angelegt_am: vor(98) });

	stand.shot('fw-1', 11, 200);
	stand.shot('ca-1', 21, 190);
	stand.shot('es-1', 41, 170);
	stand.shot('ca-2', 22, 150, { mahlgrad: 19.5, laufzeit: 13 });
	stand.shot('h-ca-1', 51, 100);
	stand.shot('h-ca-2', 52, 95);
	stand.shot('h-la-1', 61, 90);
	stand.shot('h-es-1', 71, 80);
	stand.shot('fw-2', 12, 30, { mahlgrad: 19.5, staerke: -1 });
	stand.shot('ca-3', 22, 2, { mahlgrad: 19, staerke: -1, verunglueckt: 1 });
	stand.shot('la-1', 31, 1, { kein_shot: 1 });
	eintragen('mahlgrad_aenderung', {
		id: 3,
		packung_id: 1,
		von: 20,
		auf: 19.5,
		grund: 'vorschlag',
		geaendert_am: vor(60)
	});
	for (const [stelle, shot_id] of ['fw-1', 'ca-1', 'ca-2'].entries()) {
		eintragen('uebliche_laufzeit', { id: stelle + 1, shot_id });
	}
	for (const shot_id of ['fw-2', 'ca-2', 'la-1'])
		eintragen('kurve', { shot_id, punkte: '[[0,0],[1000,30]]' });
	const passt = { zaehlt_grund: 'vergleich-passt' };
	eintragen('duell', { ...passt, id: 1, shot_id: 'fw-2', vergleichs_shot_id: 'fw-1' });
	eintragen('duell', {
		...passt,
		id: 2,
		shot_id: 'ca-2',
		vergleichs_shot_id: 'ca-1',
		urteil: 'besser',
		folge: 'neue-beste',
		beantwortet_am: vor(149)
	});
	eintragen('duell', {
		...passt,
		id: 3,
		shot_id: 'h-ca-2',
		vergleichs_shot_id: 'h-ca-1',
		urteil: 'schlechter',
		folge: 'beste-bleibt',
		beantwortet_am: vor(94)
	});
	eintragen('beste_wechsel', {
		id: 20,
		rezeptversion_id: 22,
		grund: 'duell',
		shot_id: 'ca-2',
		duell_id: 2,
		gewechselt_am: vor(149)
	});
}

export async function umgestelltStarten(
	jetzt: Date,
	fuellen: (stand: ReturnType<typeof alterStand>) => void
): Promise<void> {
	const ordner = mkdtempSync(join(tmpdir(), 'bohnzo-'));
	onTestFinished(() => rmSync(ordner, { recursive: true }));
	const pfad = join(ordner, 'bohnzo.sqlite');
	const alte = await datenbankOeffnen(pfad, bisStand(3));
	fuellen(alterStand(alte, jetzt));
	alte.close();
	await datenbankStarten(pfad);
}

export const vierGetraenkeStarten = (jetzt: Date) => umgestelltStarten(jetzt, vierGetraenkeAnlegen);
