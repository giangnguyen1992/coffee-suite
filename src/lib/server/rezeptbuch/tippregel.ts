import { isDeepStrictEqual } from 'node:util';
import { grenzenPruefen } from '#lib/maschinengrenzen.ts';
import type { Duellurteil, EntschiedeneFolge } from './duellregel';
import { ertragVon } from './mengenregel';
import type { Art } from './startwerte';
import { aufZehntel, ohneRechenrest, RECHENREST, type Druckverlauf } from './werte';

const VOLLER_SCHRITT = { ertrag: 4, temperatur: 2 };
const OHNE_SIEG_BIS_ENDE = 3;
const ALLE_SCHRITTE = ['weniger-ertrag', 'mehr-ertrag', 'heisser', 'kuehler'] as const;

type Wert = keyof typeof VOLLER_SCHRITT;
type Schritt = (typeof ALLE_SCHRITTE)[number];
type Reglergrund = 'zu-schwach' | 'zu-kraeftig' | 'sauer' | 'bitter';
type Tippgrund = Reglergrund | 'uebers-ziel' | 'richtung-stimmt' | 'grenze' | 'anderer-wert';
type Reglerstand = Record<'staerke' | 'geschmack', number | null>;

export interface Einstellungen {
	dosis: number;
	verhaeltnis: number;
	temperatur: number;
	druckverlauf: Druckverlauf;
	mahlgradAbstand: number;
}

type Version = Einstellungen & { id: number };

export interface EntschiedenesDuell {
	verglichene: Version;
	neue: Version;
	urteil: Duellurteil;
	folge: EntschiedeneFolge;
	regler: Reglerstand;
}

export interface Tipplage {
	beste: Version;
	art: Art;
	regler: Reglerstand;
	sieg: { verglichene: Version } | null;
	duelle: EntschiedenesDuell[];
}

interface Schrittangaben {
	wert: Wert;
	vorzeichen: 1 | -1;
	regler: keyof Reglerstand;
	seite: 1 | -1;
	grund: Reglergrund;
	andererWert: Schritt;
	gegenteil: Schritt;
}

const SCHRITTE: Record<Schritt, Schrittangaben> = {
	'weniger-ertrag': {
		wert: 'ertrag',
		vorzeichen: -1,
		regler: 'staerke',
		seite: -1,
		grund: 'zu-schwach',
		andererWert: 'heisser',
		gegenteil: 'mehr-ertrag'
	},
	'mehr-ertrag': {
		wert: 'ertrag',
		vorzeichen: 1,
		regler: 'staerke',
		seite: 1,
		grund: 'zu-kraeftig',
		andererWert: 'kuehler',
		gegenteil: 'weniger-ertrag'
	},
	heisser: {
		wert: 'temperatur',
		vorzeichen: 1,
		regler: 'geschmack',
		seite: -1,
		grund: 'sauer',
		andererWert: 'mehr-ertrag',
		gegenteil: 'kuehler'
	},
	kuehler: {
		wert: 'temperatur',
		vorzeichen: -1,
		regler: 'geschmack',
		seite: 1,
		grund: 'bitter',
		andererWert: 'weniger-ertrag',
		gegenteil: 'heisser'
	}
};

interface Groesse {
	anteil: 1 | 0.5;
	nachZuWeit: boolean;
}

interface Aenderung {
	schritt: Schritt;
	um: number;
}

interface Kandidat {
	schritt: Schritt;
	verloren: number;
	groesse: Groesse | null;
	erlaubt: boolean;
}

type Regeltipp = ReturnType<typeof tippAus>;

export type Regelergebnis =
	| { art: 'steht'; grund: 'passt-so' | 'ohne-sieg'; weiter: Regeltipp | null }
	| { art: 'regler-fehlen' }
	| Regeltipp;

export function tippNachRegeln(lage: Tipplage): Regelergebnis {
	const { beste, regler } = lage;
	const sieg = lage.sieg && aenderungZwischen(lage.sieg.verglichene, beste);
	const erster = ersterSchritt(lage) ?? sieg?.schritt ?? null;
	const kandidaten = reihenfolge(erster ?? 'weniger-ertrag', regler).map((schritt): Kandidat => {
		const groesse = groesseVon(schritt, lage, sieg);
		return {
			schritt,
			verloren: verloreneMit(schritt, beste, lage.duelle).length,
			groesse,
			erlaubt: groesse !== null && istErlaubt(beste, schritt, groesse.anteil)
		};
	});
	const uebrig = kandidaten.find(({ erlaubt }) => erlaubt);
	const alsTipp = (gewaehlter: Kandidat, groesse: Groesse) =>
		tippAus(
			beste,
			gewaehlter.schritt,
			groesse,
			grundFinden(gewaehlter, groesse, { kandidaten, regler, sieg })
		);
	const tipp = uebrig?.groesse ? alsTipp(uebrig, uebrig.groesse) : null;

	const steht = (grund: 'passt-so' | 'ohne-sieg'): Regelergebnis => {
		if (tipp) return { art: 'steht', grund, weiter: tipp };
		const [seltenster] = kandidaten
			.filter(({ schritt }) => istErlaubt(beste, schritt, 1))
			.sort((einer, anderer) => einer.verloren - anderer.verloren);
		const weiter = seltenster ? alsTipp(seltenster, { anteil: 1, nachZuWeit: false }) : null;
		return { art: 'steht', grund, weiter };
	};
	if (regler.staerke === 0 && regler.geschmack === 0) return steht('passt-so');
	if (ohneSiegInFolge(lage) >= OHNE_SIEG_BIS_ENDE) return steht('ohne-sieg');
	if (!erster) return { art: 'regler-fehlen' };
	return tipp ?? steht('ohne-sieg');
}

export function istGleich(eine: Einstellungen, andere: Einstellungen): boolean {
	return unterschiede(eine, andere).length === 0;
}

function unterschiede(eine: Einstellungen, andere: Einstellungen): (keyof Einstellungen)[] {
	const verschieden: Record<keyof Einstellungen, boolean> = {
		dosis: eine.dosis !== andere.dosis,
		verhaeltnis: Math.abs(eine.verhaeltnis - andere.verhaeltnis) >= RECHENREST,
		temperatur: eine.temperatur !== andere.temperatur,
		druckverlauf: !isDeepStrictEqual(eine.druckverlauf, andere.druckverlauf),
		mahlgradAbstand: eine.mahlgradAbstand !== andere.mahlgradAbstand
	};
	const felder = ['dosis', 'verhaeltnis', 'temperatur', 'druckverlauf', 'mahlgradAbstand'] as const;
	return felder.filter((feld) => verschieden[feld]);
}

function aenderungZwischen(von: Einstellungen, auf: Einstellungen): Aenderung | null {
	const [feld, ...weitere] = unterschiede(von, auf);
	if (weitere.length > 0 || (feld !== 'verhaeltnis' && feld !== 'temperatur')) return null;
	const [wert, einheit] = feld === 'verhaeltnis' ? ['ertrag', auf.dosis] : [feld, 1];
	const um = (auf[feld] - von[feld]) * einheit;
	const schritt = schrittMit((einer) => einer.wert === wert && einer.vorzeichen * um > 0);
	return schritt && { schritt, um: aufZehntel(Math.abs(um)) };
}

function reglerschritt(regler: keyof Reglerstand, stand: Reglerstand): Schritt | null {
	return schrittMit((einer) => einer.regler === regler && einer.seite * (stand[regler] ?? 0) > 0);
}

function schrittMit(passt: (angaben: Schrittangaben) => boolean): Schritt | null {
	return ALLE_SCHRITTE.find((schritt) => passt(SCHRITTE[schritt])) ?? null;
}

function ersterSchritt({ regler, art }: Tipplage): Schritt | null {
	const staerke = Math.abs(regler.staerke ?? 0);
	const geschmack = Math.abs(regler.geschmack ?? 0);
	const staerkeZuerst = staerke === geschmack ? art === 'milch' : staerke > geschmack;
	return reglerschritt(staerkeZuerst ? 'staerke' : 'geschmack', regler);
}

function reihenfolge(erster: Schritt, regler: Reglerstand): Schritt[] {
	const { gegenteil, andererWert } = SCHRITTE[erster];
	const zweiter = reglerschritt(SCHRITTE[andererWert].regler, regler) ?? andererWert;
	return [erster, zweiter, gegenteil, SCHRITTE[zweiter].gegenteil];
}

function verloreneMit(
	schritt: Schritt,
	gegen: { id: number },
	duelle: EntschiedenesDuell[]
): (EntschiedenesDuell & Aenderung)[] {
	return duelle.flatMap((duell) => {
		const aenderung = aenderungZwischen(duell.verglichene, duell.neue);
		const verloren = duell.folge === 'beste-bleibt' && duell.verglichene.id === gegen.id;
		return verloren && aenderung?.schritt === schritt ? [{ ...duell, ...aenderung }] : [];
	});
}

function groesseVon(
	schritt: Schritt,
	{ beste, regler, sieg: gewonnen, duelle }: Tipplage,
	sieg: Aenderung | null
): Groesse | null {
	const { wert, gegenteil } = SCHRITTE[schritt];
	const voll = VOLLER_SCHRITT[wert];
	const verlorene = verloreneMit(schritt, beste, duelle);
	const [letztes] = verlorene;
	if (letztes) {
		const nurVolle = verlorene.every(({ um }) => um >= voll);
		return nurVolle && gingZuWeit(schritt, letztes, regler)
			? { anteil: 0.5, nachZuWeit: true }
			: null;
	}
	const halb: Groesse = { anteil: 0.5, nachZuWeit: false };
	if (sieg?.schritt === gegenteil) return sieg.um < voll ? null : halb;
	if (gewonnen && sieg?.schritt === schritt && sieg.um < voll) {
		const ergebnis = { ...beste, ...geaendert(beste, schritt, halb.anteil) };
		const verbraucht =
			verloreneMit(schritt, gewonnen.verglichene, duelle).length > 0 ||
			geschlageneAus(duelle).some((geschlagene) => istGleich(geschlagene, ergebnis));
		return verbraucht ? null : halb;
	}
	return { anteil: 1, nachZuWeit: false };
}

function geschlageneAus(duelle: EntschiedenesDuell[]): Version[] {
	return duelle.map(({ folge, neue, verglichene }) =>
		folge === 'beste-bleibt' ? neue : verglichene
	);
}

function gingZuWeit(
	schritt: Schritt,
	{ urteil, regler }: EntschiedenesDuell,
	reglerDerBesten: Reglerstand
): boolean {
	const { regler: seiner, seite } = SCHRITTE[schritt];
	const stehtJenseits = (stand: Reglerstand) => (stand[seiner] ?? 0) * seite < 0;
	return urteil === 'schlechter' && stehtJenseits(regler) && !stehtJenseits(reglerDerBesten);
}

function istErlaubt(beste: Einstellungen, schritt: Schritt, anteil: Groesse['anteil']): boolean {
	const geprueft = schritt === 'heisser' ? 1 : anteil;
	return grenzenPruefen(geaendert(beste, schritt, geprueft)).length === 0;
}

function geaendert(beste: Einstellungen, schritt: Schritt, anteil: Groesse['anteil']) {
	const { wert, vorzeichen } = SCHRITTE[schritt];
	const { dosis, verhaeltnis, temperatur, druckverlauf } = beste;
	const um = vorzeichen * anteil * VOLLER_SCHRITT[wert];
	const bisherige = { dosis, verhaeltnis, temperatur, druckverlauf, wert, um };
	if (wert === 'temperatur') return { ...bisherige, temperatur: ohneRechenrest(temperatur + um) };
	const ertrag = ohneRechenrest(ohneRechenrest(dosis * verhaeltnis) + um);
	return { ...bisherige, verhaeltnis: ohneRechenrest(ertrag / dosis, 15) };
}

function tippAus(beste: Version, schritt: Schritt, { anteil }: Groesse, grund: Tippgrund) {
	const neue = geaendert(beste, schritt, anteil);
	return {
		art: 'tipp' as const,
		von: 'regeln' as const,
		kennung: `regeln-${beste.id}-${schritt}-${Math.abs(neue.um)}`,
		...neue,
		ertrag: ertragVon(neue),
		grund
	};
}

function grundFinden(
	gewaehlter: Kandidat,
	{ nachZuWeit }: Groesse,
	{
		kandidaten,
		regler,
		sieg
	}: { kandidaten: Kandidat[]; regler: Reglerstand; sieg: Aenderung | null }
): Tippgrund {
	const { schritt } = gewaehlter;
	if (nachZuWeit) return 'uebers-ziel';
	if (reglerschritt(SCHRITTE[schritt].regler, regler) === schritt) return SCHRITTE[schritt].grund;
	if (sieg?.schritt === schritt) return 'richtung-stimmt';
	const davor = kandidaten.slice(0, kandidaten.indexOf(gewaehlter));
	return davor.some(({ groesse, erlaubt }) => groesse !== null && !erlaubt)
		? 'grenze'
		: 'anderer-wert';
}

function ohneSiegInFolge({ beste, duelle }: Tipplage): number {
	const ende = duelle.findIndex(
		({ folge, verglichene }) => folge !== 'beste-bleibt' || verglichene.id !== beste.id
	);
	return ende === -1 ? duelle.length : ende;
}
