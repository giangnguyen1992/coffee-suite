import { datenbank } from '../datenbank';
import {
	besteWaehlen,
	bestellen,
	dosisAendern,
	mahlgradEintragen,
	mahlgradZurueck,
	mitrueckenBeantworten,
	packungLeer,
	packungOeffnen,
	packungSpeichern,
	rezept,
	reglerSetzen,
	rezeptversion,
	shotAendern,
	shotEintragen,
	tippAblegen,
	tippAblehnen,
	tippAnnehmen,
	urteilen,
	type Druckverlauf,
	type Getraenk,
	type Roestgrad
} from './index';

const ANFANG = Date.parse('2026-12-24T08:12:00.000Z');
export const MINUTE = 60 * 1000;
export const STUNDE = 60 * MINUTE;
export const nach = (millisekunden: number) => new Date(ANFANG + millisekunden);
export const JETZT = nach(0);

let vergangen = 0;
export const spaeter = () => nach(++vergangen * MINUTE);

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
	besteWechseln(Number(lastInsertRowid));
	return Number(lastInsertRowid);
}

export function besteWechseln(rezeptversionId: number): void {
	datenbank()
		.prepare(
			`INSERT INTO beste_wechsel (rezeptversion_id, grund, gewechselt_am) VALUES (?, 'duell', ?)`
		)
		.run(rezeptversionId, JETZT.toISOString());
}

export function rezeptLesen(
	kuerzel: string,
	bohneId: number,
	getraenk: Getraenk,
	jetzt = nach(vergangen * MINUTE)
) {
	const gelesen = rezept({ kuerzel, bohneId, getraenk }, jetzt);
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
	shotAendern({ id: shotId, verunglueckt: true });
}

export function leeren(packungId: number): void {
	packungLeer({ packungId, jetzt: spaeter() });
}

export function rezeptAn(
	kuerzel: string,
	bohneId: number,
	{ getraenk = 'milchgetraenk', abstand = 0 }: { getraenk?: Getraenk; abstand?: number } = {}
) {
	const erstes = erstesRezept(kuerzel, bohneId, getraenk).beste;
	neueBeste(erstes.id, { ...erstes, abstand });
	const stand = (jetzt?: Date) => rezeptLesen(kuerzel, bohneId, getraenk, jetzt);
	const packung = () => {
		const offene = stand().packung;
		if (!offene) throw new Error(`Von Bohne ${bohneId} ist keine Packung offen`);
		return offene;
	};
	const amBildschirm = () => ({
		aenderungId: packung().letzteAenderung?.id ?? 0,
		vorschlagId: packung().vorschlag?.id ?? null,
		kuerzel,
		jetzt: spaeter()
	});
	const eintragen = (
		mahlgrad: number,
		anders: Partial<Parameters<typeof mahlgradEintragen>[0]> = {}
	) => {
		const { aenderungId: _, ...gesehen } = amBildschirm();
		return mahlgradEintragen({
			...gesehen,
			rezeptversionId: stand().beste.id,
			packungId: packung().id,
			quelle: 'app',
			mahlgrad,
			...anders
		});
	};
	return {
		stand,
		packung,
		amBildschirm,
		mahlgrad: () => stand().beste.mahlgrad,
		dosieren: (dosis: number, rezeptversionId = stand().beste.id) =>
			dosisAendern({ rezeptversionId, dosis, jetzt: spaeter() }),
		striche: () => {
			const { vorschlag } = packung();
			return vorschlag && vorschlag.auf - vorschlag.von;
		},
		eintragen,
		stellen: (...eingabe: Parameters<typeof eintragen>) => eintragen(...eingabe).ergebnis,
		shot: (laufzeit: number | null, anders: Partial<Parameters<typeof shotEintragen>[0]> = {}) => {
			const jetzt = spaeter();
			const shot = {
				...VON_HAND,
				id: `shot-${jetzt.getTime()}`,
				rezeptversionId: stand().beste.id,
				packungId: packung().id,
				bestellungId: null,
				mahlgrad: stand().beste.mahlgrad ?? 0,
				ertrag: 36,
				laufzeit,
				zeitpunkt: jetzt,
				jetzt,
				...anders
			};
			shotEintragen(shot);
			return shot;
		},
		annehmen: (gesehen: { aenderungId?: number; vorschlagId?: number | null; jetzt?: Date } = {}) =>
			mitrueckenBeantworten({ ...amBildschirm(), antwort: 'annehmen', ...gesehen }),
		passtSo: (gesehen: { aenderungId?: number; vorschlagId?: number | null } = {}) =>
			mitrueckenBeantworten({ ...amBildschirm(), antwort: 'passt-so', ...gesehen }),
		zurueck: (aenderungId = amBildschirm().aenderungId) =>
			mahlgradZurueck({ aenderungId, kuerzel, jetzt: spaeter() })
	};
}

export function mitDuellen(
	kuerzel: string,
	bohneId: number,
	wahl?: Parameters<typeof rezeptAn>[2]
) {
	const person = rezeptAn(kuerzel, bohneId, wahl);
	return {
		...person,
		versuch: (dosis: number) => {
			const ergebnis = person.dosieren(dosis);
			if (!('rezeptversionId' in ergebnis)) throw new Error(`Es kam ${ergebnis.ergebnis}`);
			return ergebnis.rezeptversionId;
		},
		trinken: (
			rezeptversionId = person.stand().beste.id,
			anders: Partial<Parameters<typeof shotEintragen>[0]> = {}
		) => {
			const ertrag = rezeptversion(rezeptversionId)?.ertrag ?? null;
			return person.shot(30, { rezeptversionId, ertrag, ...anders }).id;
		},
		besteId: () => person.stand().beste.id,
		waehlen: (rezeptversionId: number) => besteWaehlen({ rezeptversionId, jetzt: spaeter() })
	};
}

export function nichtEingemahlen(wahl?: Parameters<typeof rezeptAn>[2]) {
	const { bohneId, packungId } = offeneBohne();
	const giang = mitDuellen('G', bohneId, wahl);
	giang.stellen(20);
	return { bohneId, packungId, giang };
}

export function eingemahlen() {
	const { giang, ...weiteres } = bestaetigt();
	return { ...weiteres, giang, alte: giang.besteId(), erster: giang.trinken() };
}

function bestaetigt(wahl?: Parameters<typeof rezeptAn>[2]) {
	const { bohneId, packungId, giang } = nichtEingemahlen(wahl);
	const helena = mitDuellen('H', bohneId, wahl);
	giang.passtSo();
	return { bohneId, packungId, giang, helena };
}

export const urteil = (
	shotId: string,
	antwort: Parameters<typeof urteilen>[0]['urteil'],
	jetzt = spaeter()
) => urteilen({ shotId, urteil: antwort, quelle: 'app', jetzt });

export function mitTipps({
	getraenk = 'milchgetraenk',
	...werte
}: Partial<Werte> & { getraenk?: Getraenk } = {}) {
	const { bohneId, packungId, giang, helena } = bestaetigt({ getraenk });
	const start = giang.stand().beste;
	const alte = neueBeste(start.id, { ...start, abstand: 0, ...werte });
	const wahl = { kuerzel: 'G', bohneId, getraenk };
	const erster = giang.trinken();
	const regeln = (staerke: number | null, geschmack: number | null, shotId = erster) =>
		reglerSetzen({ shotId, staerke, geschmack, jetzt: spaeter() });
	const angebot = () => {
		const { tipp } = giang.stand();
		const offenes = tipp?.art === 'steht' ? tipp.weiter : tipp;
		if (offenes?.art !== 'tipp') throw new Error(`Es kam ${JSON.stringify(tipp)}`);
		return offenes;
	};
	const probieren = (kennung = angebot().kennung) =>
		tippAnnehmen({ ...wahl, kennung, jetzt: spaeter() });
	const vonClaude = (
		geaenderte: Partial<Parameters<typeof tippAblegen>[0]>,
		begruendung = 'Mehr Süße'
	) => tippAblegen({ ...wahl, begruendung, jetzt: spaeter(), ...geaenderte });
	return {
		...giang,
		bohneId,
		packungId,
		helena,
		alte,
		erster,
		wahl,
		regeln,
		angebot,
		probieren,
		tipp: () => giang.stand().tipp,
		ablehnen: (kennung = angebot().kennung) => tippAblehnen({ ...wahl, kennung, jetzt: spaeter() }),
		vonClaude,
		mutig: (geaenderte: Parameters<typeof vonClaude>[0], erwarteteLaufzeit = 25) => {
			const ergebnis = vonClaude({ ...geaenderte, entdecker: { erwarteteLaufzeit } });
			if (ergebnis.ergebnis !== 'gespeichert') throw new Error(`Es kam ${ergebnis.ergebnis}`);
			return ergebnis.rezeptversionId;
		},
		entdecker: () => {
			const { entdecker } = giang.stand();
			if (!entdecker) throw new Error('Es wartet kein Vorschlag im Entdecker-Modus');
			return entdecker;
		},
		duellieren: (
			antwort: Parameters<typeof urteil>[1],
			regler: [number | null, number | null] = [null, null]
		) => {
			const angenommen = probieren();
			if (angenommen.ergebnis !== 'angenommen') throw new Error('Der Tipp war überholt');
			const shotId = giang.trinken(angenommen.rezeptversionId);
			urteil(shotId, antwort);
			regeln(...regler, shotId);
			return { shotId, rezeptversionId: angenommen.rezeptversionId };
		}
	};
}
