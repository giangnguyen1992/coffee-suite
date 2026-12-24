import { datenbank } from '../datenbank';
import {
	bestellen,
	packungOeffnen,
	packungSpeichern,
	rezept,
	type Druckverlauf,
	type Getraenk,
	type Roestgrad
} from './index';

const ANFANG = Date.parse('2026-12-24T08:12:00.000Z');
export const MINUTE = 60 * 1000;
export const STUNDE = 60 * MINUTE;
export const nach = (millisekunden: number) => new Date(ANFANG + millisekunden);
export const JETZT = nach(0);

export function bohneAnlegen(roestgrad: Roestgrad = 'mittel'): number {
	const { lastInsertRowid } = datenbank()
		.prepare(
			`INSERT INTO bohne (name, roestgrad, entkoffeiniert, geschmackswoerter, pastellfarbe, quelle, angelegt_am)
			VALUES ('Nordlicht', ?, 0, '[]', 'rosa', 'app', '2026-12-01T00:00:00.000Z')`
		)
		.run(roestgrad);
	return Number(lastInsertRowid);
}

export function offeneBohne(roestgrad?: Roestgrad) {
	const bohneId = bohneAnlegen(roestgrad);
	const packungId = packungSpeichern({ bohneId, jetzt: JETZT });
	packungOeffnen({ packungId, jetzt: JETZT });
	return { bohneId, packungId };
}

export function grundwertSetzen(packungId: number, auf: number): void {
	datenbank()
		.prepare(
			`INSERT INTO mahlgrad_aenderung (packung_id, auf, quelle, grund, geaendert_am)
			VALUES (?, ?, 'app', 'erster', ?)`
		)
		.run(packungId, auf, JETZT.toISOString());
}

export interface Werte {
	dosis: number;
	verhaeltnis: number;
	temperatur: number;
	druckverlauf: Druckverlauf;
}

export function startvorschlagAnlegen(
	bohneId: number,
	art: 'milch' | 'espresso',
	{ druckverlauf, ...werte }: Werte,
	begruendung: string
): void {
	datenbank()
		.prepare(
			`INSERT INTO startvorschlag
			VALUES (@bohneId, @art, @dosis, @verhaeltnis, @temperatur, @druckverlauf, @begruendung, '2026-12-01T00:00:00.000Z')`
		)
		.run({ bohneId, art, ...werte, druckverlauf: JSON.stringify(druckverlauf), begruendung });
}

export const MUTIG = {
	dosis: 16.5,
	verhaeltnis: 2.3,
	temperatur: 95,
	druckverlauf: {
		vorbruehen: null,
		stufen: [{ druck: 6, dauer: 33 }],
		abfall: { dauer: 7, druck: 2 }
	},
	abstand: 1.5
};

export function neueBeste(
	vorgaengerId: number,
	{ druckverlauf, ...werte }: Werte & { abstand: number } = MUTIG
): number {
	const { lastInsertRowid } = datenbank()
		.prepare(
			`INSERT INTO rezeptversion (rezept_id, nummer, vorgaenger_id, dosis, verhaeltnis, temperatur,
				druckverlauf, mahlgrad_abstand, herkunft, angelegt_am)
			SELECT rezept_id, nummer + 1, id, @dosis, @verhaeltnis, @temperatur,
				@druckverlauf, @abstand, herkunft, @am
			FROM rezeptversion WHERE id = @vorgaengerId`
		)
		.run({
			...werte,
			vorgaengerId,
			druckverlauf: JSON.stringify(druckverlauf),
			am: JETZT.toISOString()
		});
	datenbank()
		.prepare(
			`INSERT INTO beste_wechsel (rezeptversion_id, grund, gewechselt_am) VALUES (?, 'duell', ?)`
		)
		.run(lastInsertRowid, JETZT.toISOString());
	return Number(lastInsertRowid);
}

export function rezeptLesen(kuerzel: string, bohneId: number, getraenk: Getraenk) {
	const gelesen = rezept({ kuerzel, bohneId, getraenk });
	if (!gelesen) throw new Error(`${kuerzel} hat kein Rezept für ${getraenk}`);
	return gelesen;
}

export function tippen(
	kuerzel: string,
	bohneId: number,
	getraenk: Getraenk,
	weiteres: { rezeptversionId?: number; uebernehmen?: number; jetzt?: Date } = {}
) {
	return bestellen({ kuerzel, bohneId, getraenk, jetzt: JETZT, ...weiteres });
}

export function bestellt(...eingabe: Parameters<typeof tippen>) {
	const versuch = tippen(...eingabe);
	if (versuch.ergebnis !== 'bestellt') throw new Error(`Es kam ${versuch.ergebnis}`);
	return versuch.bestellung;
}

export function erstesRezept(kuerzel: string, bohneId: number, getraenk: Getraenk) {
	const versuch = tippen(kuerzel, bohneId, getraenk);
	if (versuch.ergebnis === 'besetzt') {
		bestellt(kuerzel, bohneId, getraenk, { uebernehmen: versuch.bestellung.id });
	}
	return rezeptLesen(kuerzel, bohneId, getraenk);
}

export const VON_HAND = {
	mahlgrad: 21,
	dosis: 18,
	ertrag: null,
	laufzeit: null,
	sekundenDisplay: null,
	werteVon: 'hand',
	kurve: null,
	quelle: 'claude'
} as const;

export function verunglueckt(shotId: string): void {
	datenbank().prepare('UPDATE shot SET verunglueckt = 1 WHERE id = ?').run(shotId);
}
