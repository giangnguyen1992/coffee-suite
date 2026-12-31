import type { FrischerStand } from './frischerStand.svelte.ts';
import * as geschmack from './geschmack.remote.ts';
import { STUFEN } from './geschmackssaetze.ts';
import { neuLadenWennGesperrt } from './gesperrt.ts';
import { KEINE_ANTWORT, UEBERHOLT } from './getraenkweg.svelte.ts';
import { nachfrageweg } from './nachfrageweg.svelte.ts';
import type { Kaufurteil, Stelle } from './server/geschmack/index.ts';
import type { Zeugnisperson, Zeugnisseite, Zeugnisstand } from './server/zeugnisstand.ts';

export type Antwort =
	| { stelle: Stelle; kaufurteil?: undefined }
	| { kaufurteil: Kaufurteil; stelle?: undefined };
export type Punkt = { x: number; y: number };
export type Feld = 'karte' | 'treppe';
export type Richtung = { rechts: number; hoch: number };
export type Zeugnisweg = ReturnType<typeof zeugniswegErzeugen>;

type Antworten = { stelle?: Stelle; kaufurteil?: Kaufurteil };

const BIS_ZUM_NAECHSTEN_SCHRITT = { karte: 900, treppe: 1500 };
const MITTE: Stelle = { fruchtig: 0.5, kraeftig: 0.5 };
const SCHRITTWEITE = 0.05;

export function zeugniswegErzeugen({
	seite,
	frisch,
	bildschirmWechseln
}: {
	seite: Zeugnisseite;
	frisch: FrischerStand<Zeugnisstand>;
	bildschirmWechseln: (wechseln: () => void) => void;
}) {
	const { angefragt, ansicht } = seite;
	const { packungId } = seite.stand;
	const fehltEineStelle = seite.stand.personen.some(
		({ kuerzel, stelle }) => seite.runde.includes(kuerzel) && !stelle
	);
	const nochOhneKrone = seite.stand.personen.flatMap(({ kuerzel, istTraumbohne }) =>
		istTraumbohne ? [] : kuerzel
	);
	let kroneLiegt = false;
	let runde = $state.raw(seite.runde);
	let schritt = $state<Feld | 'nachsehen'>(
		ansicht !== 'schritte' ? 'nachsehen' : fehltEineStelle ? 'karte' : 'treppe'
	);
	let kommtVonDerTreppe = $state(false);
	let angetippt = $state<string | null>(null);
	let zuletzt = $state<string>();
	let unterwegs = $state.raw<Partial<Record<string, Antworten>>>({});
	let griffe = $state(0);
	let versuch = $state.raw<{ kuerzel: string; antwort: Antwort }>();
	let knopfLaeuft = $state(false);
	let meldung = $state<string>();

	const personen = $derived(
		frisch.stand.personen.map((person) => mitAntwort(person, unterwegs[person.kuerzel]))
	);
	const gezeigte = $derived(
		personen.map((person) =>
			versuch?.kuerzel === person.kuerzel ? mitAntwort(person, versuch.antwort) : person
		)
	);
	const gefragte = $derived(personen.filter(({ kuerzel }) => runde.includes(kuerzel)));
	const fehlende = $derived(
		gefragte.filter(({ stelle, kaufurteil }) => (schritt === 'karte' ? !stelle : !kaufurteil))
	);
	const dran = $derived.by(() => {
		const naechste = fehlende.some(({ kuerzel }) => kuerzel === angefragt)
			? angefragt
			: fehlende[0]?.kuerzel;
		const reihe = schritt === 'nachsehen' ? [angefragt] : [naechste, zuletzt, angefragt];
		const [gefundene = personen[0]] = [angetippt, ...reihe].flatMap(
			(eines) => personen.find(({ kuerzel }) => kuerzel === eines) ?? []
		);
		if (!gefundene) throw new Error(`Zur Packung ${packungId} steht niemand auf der Seite`);
		return gefundene;
	});
	const unfertige = $derived(
		ansicht === 'bleibts-dabei'
			? gefragte
			: gefragte.filter(({ stelle, kaufurteil }) => !stelle || !kaufurteil)
	);
	const wirdGefragt = $derived(
		frisch.stand.istLeer &&
			unfertige.length > 0 &&
			(schritt !== 'nachsehen' || ansicht === 'bleibts-dabei')
	);
	const kannFehlen = $derived.by(() => {
		if (ansicht === 'bleibts-dabei') {
			const andere = gefragte.find(({ kuerzel }) => kuerzel !== dran.kuerzel);
			return gefragte.length > 1 ? andere : undefined;
		}
		return fehlende.length < gefragte.length ? fehlende[0] : undefined;
	});
	const istUnterwegs = $derived(Object.values(unterwegs).some(Boolean));
	const traegtKrone = $derived.by(() => {
		const istVerdient =
			schritt === 'nachsehen' && personen.some(({ istTraumbohne }) => istTraumbohne);
		return (kroneLiegt = istVerdient && (kroneLiegt || !istUnterwegs));
	});
	const neuTraeumende = $derived(
		personen.filter(
			({ kuerzel, istTraumbohne }) =>
				traegtKrone && istTraumbohne && nochOhneKrone.includes(kuerzel)
		)
	);
	const alleHabenGeantwortet = $derived(
		schritt !== 'nachsehen' &&
			fehlende.length === 0 &&
			!kommtVonDerTreppe &&
			!knopfLaeuft &&
			!versuch &&
			griffe === 0 &&
			!istUnterwegs
	);

	$effect(weiterGehen);

	function weiterGehen() {
		if (!alleHabenGeantwortet || schritt === 'nachsehen') return;
		const wecker = setTimeout(
			() => bildschirmWechseln(naechsterSchritt),
			BIS_ZUM_NAECHSTEN_SCHRITT[schritt]
		);
		return () => clearTimeout(wecker);
	}

	function naechsterSchritt() {
		schritt = schritt === 'karte' && unfertige.length > 0 ? 'treppe' : 'nachsehen';
		angetippt = null;
	}

	async function senden<Ergebnis>(
		aufrufen: () => Promise<Ergebnis>
	): Promise<Ergebnis | undefined> {
		meldung = undefined;
		try {
			return await frisch.mitFrischemStand(aufrufen);
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
			await frisch.auffrischen();
			meldung = KEINE_ANTWORT;
			return undefined;
		}
	}

	async function speichern(kuerzel: string): Promise<void> {
		const antwort = unterwegs[kuerzel];
		if (!antwort) return;
		const ergebnis = await senden(() =>
			geschmack.zeugnisSpeichern({ packungId, kuerzel, ...antwort })
		);
		if (unterwegs[kuerzel] === antwort) {
			unterwegs = { ...unterwegs, [kuerzel]: undefined };
			if (ergebnis === 'geschlossen') meldung = UEBERHOLT;
		}
		return speichern(kuerzel);
	}

	function antworten(kuerzel: string, antwort: Antwort): void {
		const vorige = unterwegs[kuerzel];
		unterwegs = { ...unterwegs, [kuerzel]: { ...vorige, ...antwort } };
		zuletzt = kuerzel;
		angetippt = schritt === 'nachsehen' ? kuerzel : null;
		kommtVonDerTreppe = false;
		versuch = undefined;
		if (!vorige) void speichern(kuerzel);
	}

	async function knopfDruecken<Ergebnis>(
		aufrufen: () => Promise<Ergebnis>
	): Promise<Ergebnis | undefined> {
		if (knopfLaeuft) return undefined;
		knopfLaeuft = true;
		const ergebnis = await senden(aufrufen);
		knopfLaeuft = false;
		return frisch.istDa ? ergebnis : undefined;
	}

	async function verlassen(danach?: string): Promise<void> {
		const { istLeer, bohne } = frisch.stand;
		await nachfrageweg.verlassen(danach, istLeer ? '/' : `/bohnen#bohne-${bohne.id}`);
	}

	return {
		get schritt() {
			return schritt;
		},
		get istNotiert() {
			return ansicht === 'schritte';
		},
		get istErledigt() {
			return ansicht === 'schritte' && unfertige.length === 0;
		},
		get bleibtsDabei() {
			return ansicht === 'bleibts-dabei';
		},
		get personen() {
			return gezeigte;
		},
		get dran() {
			return dran;
		},
		get sindAlleFertig() {
			return fehlende.length === 0;
		},
		get kannFehlen() {
			return kannFehlen;
		},
		get kannZurTreppe() {
			return schritt === 'karte' && kommtVonDerTreppe;
		},
		get spaeterfrage() {
			return wirdGefragt
				? { istDieLetzte: unfertige.every(({ spaeterGesagt }) => spaeterGesagt) }
				: null;
		},
		get versuch() {
			return versuch;
		},
		get meldung() {
			return meldung;
		},
		get istBeschaeftigt() {
			return knopfLaeuft || istUnterwegs;
		},
		get traegtKrone() {
			return traegtKrone;
		},
		get neuTraeumende() {
			return neuTraeumende;
		},
		antippen(kuerzel: string): void {
			angetippt = kuerzel;
		},
		greifen(): () => void {
			griffe += 1;
			return () => {
				griffe -= 1;
			};
		},
		antworten,
		bewegen(kuerzel: string, feld: Feld, { rechts, hoch }: Richtung): void {
			const person = gezeigte.find((eine) => eine.kuerzel === kuerzel);
			if (!person) return;
			angetippt = kuerzel;
			if (feld === 'karte') {
				const { stelle } = person;
				const bewegte = stelle && {
					fruchtig: verschieben(stelle.fruchtig, rechts),
					kraeftig: verschieben(stelle.kraeftig, hoch)
				};
				versuch = { kuerzel, antwort: { stelle: bewegte ?? MITTE } };
				return;
			}
			const nummer = person.kaufurteil ? STUFEN.indexOf(person.kaufurteil) + rechts + hoch : 1;
			const kaufurteil = STUFEN[Math.max(0, Math.min(STUFEN.length - 1, nummer))];
			if (kaufurteil) versuch = { kuerzel, antwort: { kaufurteil } };
		},
		abstellen(): void {
			if (versuch) antworten(versuch.kuerzel, versuch.antwort);
		},
		verwerfen(): void {
			versuch = undefined;
		},
		zurKarte(): void {
			bildschirmWechseln(() => {
				schritt = 'karte';
				kommtVonDerTreppe = true;
				angetippt = null;
			});
		},
		zurTreppe(): void {
			bildschirmWechseln(() => {
				schritt = 'treppe';
				kommtVonDerTreppe = false;
				angetippt = null;
			});
		},
		async kommtSpaeter({ kuerzel, spaeterGesagt }: Zeugnisperson): Promise<void> {
			if (frisch.stand.istLeer) {
				const eine = { packungId, kuerzel: [kuerzel], weissNichtMehr: spaeterGesagt };
				if (!(await knopfDruecken(() => geschmack.spaeter(eine)))) return;
			}
			bildschirmWechseln(() => {
				runde = runde.filter((eines) => eines !== kuerzel);
				angetippt = null;
				kommtVonDerTreppe = false;
			});
		},
		async spaeter(weissNichtMehr: boolean): Promise<void> {
			const warVollstaendig = ansicht === 'bleibts-dabei';
			const alle = { packungId, kuerzel: unfertige.map(({ kuerzel }) => kuerzel), weissNichtMehr };
			const ergebnis = await knopfDruecken(() => geschmack.spaeter(alle));
			switch (ergebnis) {
				case undefined:
					return;
				case 'fragt-nochmal':
					return verlassen('Okay, deine Figur fragt nochmal');
				case 'beendet':
					return verlassen(
						warVollstaendig ? 'Okay, es bleibt dabei' : 'Macht nichts, dann ohne Zeugnis'
					);
				case 'geschlossen':
					return verlassen();
				default:
					return ergebnis satisfies never;
			}
		},
		async bestaetigen(): Promise<void> {
			const alle = { packungId, kuerzel: runde };
			const ergebnis = await knopfDruecken(() => geschmack.bestaetigen(alle));
			if (ergebnis === 'gespeichert') await verlassen();
			if (ergebnis === 'geschlossen') meldung = UEBERHOLT;
		},
		fertig: () => verlassen()
	};
}

function verschieben(anteil: number, schritte: number): number {
	const verschoben = Math.max(0, Math.min(1, anteil + schritte * SCHRITTWEITE));
	return Math.round(verschoben * 1000) / 1000;
}

function mitAntwort(person: Zeugnisperson, { stelle, kaufurteil }: Antworten = {}): Zeugnisperson {
	return {
		...person,
		stelle: stelle ?? person.stelle,
		kaufurteil: kaufurteil ?? person.kaufurteil,
		quelle: stelle ? 'app' : person.quelle,
		kaufurteilQuelle: kaufurteil ? 'app' : person.kaufurteilQuelle
	};
}
