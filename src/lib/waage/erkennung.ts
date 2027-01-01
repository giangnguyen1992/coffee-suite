import {
	ANGESTOSSEN_ZEHNTEL,
	letzterBis,
	LUECKE_MS,
	punktLesen,
	SPRUNG_ZEHNTEL,
	steigt,
	stoerungFinden,
	ZUGABE_MS_JE_ZEHNTEL,
	type Messpunkt,
	type Punkt,
	type Stoerung
} from './punkt.ts';
import { fliesstSeit, neuesSteigen, steigenVerfolgen, type Steigen } from './verpasst.ts';

export type { Messpunkt } from './punkt.ts';

export type Ereignis =
	| { art: 'laeuft'; um: number; beginn: number; nullpunkt: number }
	| {
			art: 'fertig';
			um: number;
			grund: 'ruhe' | 'tasseWeg';
			beginn: number;
			ende: number;
			ertrag: number;
			laufzeit: number;
	  }
	| { art: 'weiter'; um: number; beginn: number }
	| { art: 'keinShot'; um: number; grund: Stoerung | 'troepfelt' | 'tasseWeg' | 'zuWenig' };

export type Lage = {
	art: 'bereit' | 'unruhig' | 'tropft' | 'laeuft';
	nullpunkt?: number;
	verpasstAb?: number;
};

interface Wartet {
	art: 'wartet';
	nullpunkt?: number;
	abgehoben?: Abgehoben;
}

interface Prueft {
	art: 'prueft';
	nullpunkt: number;
	tropfen: Punkt;
	ungestoertAb: Punkt;
	stoerung?: Stoerung;
	abgehoben?: Abgehoben;
}

interface Laeuft {
	art: 'laeuft';
	nullpunkt: number;
	beginn: number;
	gezaehlt: Punkt[];
	letzter: Punkt;
	hoechster: number;
	ruhigster?: Punkt;
	ruheAb: number;
	wegSeit?: number;
}

interface Abgehoben {
	shot: Laeuft;
	um: number;
}

type Phase = Wartet | Prueft | Laeuft;

interface Schritt {
	phase: Phase;
	ereignis?: Ereignis;
}

const TARA_MS = 1000;
const RUHIG_MS = 1000;
const RUHIG_ZEHNTEL = 2;
const TROPFEN_ZEHNTEL = 3;
const UNTER_NULL_ZEHNTEL = -10;
const NACH_STOERUNG_MS = 1000;
const UNGESTOERT_MS = 2000;
const SHOT_AB_ZEHNTEL = 10;
const SHOT_UNTER_ZEHNTEL = 800;
const TROEPFELT_MS = 15_000;
const FERTIG_ZEHNTEL = 3;
const FERTIG_MS = 4000;
const FERTIG_FRUEH_MS = 10_000;
const FRUEH_UNTER_PROZENT = 80;
const WEG_MS = 1000;
const ERTRAG_VOR_WEG_MS = 1000;
const EBEN_RUHIG_MS = 2000;
const VERLOREN_UNTER_PROZENT = 50;
const ZU_WENIG_ZEHNTEL = 80;
const FLUSS_VON_PROZENT = 10;
const FLUSS_BIS_PROZENT = 90;
const VERSIEGT_UNTER_PROZENT = 30;
const VERSIEGT_MS = 1000;
const VERSIEGT_MIN_MS = 500;
const RUECKKEHR_MS = 10_000;
const RUECKKEHR_ZEHNTEL = 20;
const RUECKKEHR_RUHIG_MS = 500;
const RUECKKEHR_RUHIG_ZEHNTEL = 30;

export function erkennen(
	punkte: readonly Messpunkt[],
	zielmenge: number,
	tariertUm?: number
): Ereignis[] {
	return verfolgen(punkte, zielmenge, tariertUm).ereignisse;
}

export function verfolgen(
	punkte: readonly Messpunkt[],
	zielmenge: number,
	tariertUm = -Infinity
): { ereignisse: Ereignis[]; lage?: Lage } {
	const ereignisse: Ereignis[] = [];
	const verlauf: Punkt[] = [];
	const beimTipp = punkte.findLastIndex(([ms]) => ms <= tariertUm);
	let nulltBis = beimTipp < 0 ? tariertUm + TARA_MS : -Infinity;
	let phase: Phase = { art: 'wartet' };
	let steigen: Steigen | undefined;
	for (const [stelle, messpunkt] of punkte.entries()) {
		const jetzt = punktLesen(messpunkt, verlauf.at(-1));
		verlauf.push(jetzt);
		steigen = steigen ? steigenVerfolgen(steigen, verlauf, jetzt) : neuesSteigen(jetzt);
		if (jetzt.ms > nulltBis) {
			if (
				phase.art !== 'laeuft' &&
				phase.abgehoben &&
				istZurueck(phase.abgehoben, verlauf, jetzt)
			) {
				const { shot } = phase.abgehoben;
				phase = {
					...shot,
					hoechster: jetzt.zehntel,
					ruhigster: undefined,
					ruheAb: jetzt.ms,
					wegSeit: undefined
				};
				ereignisse.push({ art: 'weiter', um: jetzt.ms, beginn: shot.beginn });
			}
			const lief = phase.art === 'laeuft';
			const schritt = weitergehen(phase, verlauf, jetzt, zielmenge * 10);
			phase = schritt.phase;
			if (stelle === beimTipp && phase.art !== 'laeuft') nulltBis = tariertUm + TARA_MS;
			if (schritt.ereignis && (lief || jetzt.ms > nulltBis)) ereignisse.push(schritt.ereignis);
		}
		if (jetzt.ms <= nulltBis) {
			phase = { art: 'wartet', nullpunkt: jetzt.zehntel };
			steigen = neuesSteigen(jetzt);
		}
	}
	const letzter = verlauf.at(-1);
	if (!letzter || !steigen) return { ereignisse };
	return { ereignisse, lage: lageLesen(phase, letzter, fliesstSeit(steigen, letzter)) };
}

function lageLesen(phase: Phase, { zehntel }: Punkt, fliesstAb: number | undefined): Lage {
	const verpasstAb = phase.art === 'laeuft' ? undefined : fliesstAb;
	const { nullpunkt } = phase;
	if (nullpunkt === undefined) return { art: 'unruhig', verpasstAb };
	return { art: artLesen(phase, zehntel - nullpunkt), nullpunkt: nullpunkt / 10, verpasstAb };
}

function artLesen(phase: Phase, inTasse: number): Lage['art'] {
	if (phase.art === 'laeuft') return 'laeuft';
	const wirdGeprueft = phase.art === 'prueft';
	const istGestoert = wirdGeprueft && phase.stoerung !== undefined;
	if (Math.abs(inTasse) < TROPFEN_ZEHNTEL && !istGestoert) return 'bereit';
	const tropft = inTasse >= TROPFEN_ZEHNTEL && inTasse < SHOT_UNTER_ZEHNTEL;
	return tropft && wirdGeprueft && !phase.tropfen.springt ? 'tropft' : 'unruhig';
}

function weitergehen(phase: Phase, verlauf: Punkt[], jetzt: Punkt, ziel: number): Schritt {
	switch (phase.art) {
		case 'wartet':
			return warten(phase, verlauf, jetzt);
		case 'prueft':
			return pruefen(phase, verlauf, jetzt);
		case 'laeuft':
			return laufen(phase, verlauf, jetzt, ziel);
		default:
			return phase satisfies never;
	}
}

function warten(phase: Wartet, verlauf: Punkt[], jetzt: Punkt): Schritt {
	const { abgehoben } = phase;
	const nullpunkt = istRuhig(verlauf, jetzt) ? jetzt.zehntel : phase.nullpunkt;
	if (nullpunkt === undefined || jetzt.zehntel - nullpunkt < UNTER_NULL_ZEHNTEL) {
		return { phase: { art: 'wartet', abgehoben } };
	}
	if (jetzt.zehntel - nullpunkt < TROPFEN_ZEHNTEL) {
		return { phase: { art: 'wartet', nullpunkt, abgehoben } };
	}
	const stoerung = jetzt.springt ? 'sprung' : undefined;
	return {
		phase: { art: 'prueft', nullpunkt, tropfen: jetzt, ungestoertAb: jetzt, stoerung, abgehoben }
	};
}

function pruefen(phase: Prueft, verlauf: Punkt[], jetzt: Punkt): Schritt {
	const { nullpunkt, tropfen, ungestoertAb, abgehoben } = phase;
	const stoerung = stoerungFinden(verlauf, jetzt, ungestoertAb);
	if (stoerung) return { phase: { ...phase, ungestoertAb: jetzt, stoerung } };

	const inTasse = jetzt.zehntel - nullpunkt;
	const ungestoert = jetzt.ms - ungestoertAb.ms;
	const ruhig = istRuhig(verlauf, jetzt);
	const keinShot = (grund: Stoerung | 'troepfelt' | 'tasseWeg'): Schritt => ({
		phase: vonVorn(verlauf, jetzt, abgehoben),
		ereignis: { art: 'keinShot', um: jetzt.ms, grund }
	});
	if (ungestoert >= NACH_STOERUNG_MS) {
		if (phase.stoerung && ruhig) return keinShot(phase.stoerung);
		if (inTasse < UNTER_NULL_ZEHNTEL) return keinShot(phase.stoerung ?? 'tasseWeg');
	}

	const wieShot = inTasse >= SHOT_AB_ZEHNTEL && inTasse < SHOT_UNTER_ZEHNTEL;
	if (ungestoert >= UNGESTOERT_MS && wieShot && steigt(verlauf, jetzt)) {
		const gezaehlt = verlauf.slice(verlauf.lastIndexOf(ungestoertAb));
		if (ungestoertAb !== tropfen) {
			gezaehlt.unshift({ ...tropfen, zehntel: nullpunkt + TROPFEN_ZEHNTEL });
		}
		const beginn = tropfen.ms;
		return {
			phase: {
				art: 'laeuft',
				nullpunkt,
				beginn,
				gezaehlt,
				letzter: jetzt,
				hoechster: jetzt.zehntel,
				ruheAb: beginn
			},
			ereignis: { art: 'laeuft', um: jetzt.ms, beginn, nullpunkt: nullpunkt / 10 }
		};
	}
	const troepfelt = jetzt.ms - tropfen.ms > TROEPFELT_MS && (inTasse < SHOT_AB_ZEHNTEL || ruhig);
	if (troepfelt && ungestoert >= NACH_STOERUNG_MS) return keinShot(phase.stoerung ?? 'troepfelt');
	return { phase };
}

function laufen(bisher: Laeuft, verlauf: Punkt[], jetzt: Punkt, ziel: number): Schritt {
	const { gezaehlt, letzter, hoechster, nullpunkt } = bisher;
	const inTasse = jetzt.zehntel - nullpunkt;
	if (inTasse < UNTER_NULL_ZEHNTEL) {
		const wegSeit = jetzt.abstand > LUECKE_MS ? jetzt.ms : (bisher.wegSeit ?? jetzt.ms);
		if (jetzt.ms - wegSeit < WEG_MS) return { phase: { ...bisher, wegSeit } };
		const stand = standVorWeg(bisher, verlauf, wegSeit - ERTRAG_VOR_WEG_MS);
		return {
			phase: vonVorn(verlauf, jetzt, { shot: bisher, um: jetzt.ms }),
			ereignis: abschliessen(bisher, verlauf, stand, 'tasseWeg', jetzt.ms)
		};
	}

	const ruheMs = inTasse * 100 >= ziel * FRUEH_UNTER_PROZENT ? FERTIG_MS : FERTIG_FRUEH_MS;
	const zugabe = (jetzt.ms - letzter.ms) / ZUGABE_MS_JE_ZEHNTEL;
	if (jetzt.zehntel - letzter.zehntel > SPRUNG_ZEHNTEL + zugabe) {
		return { phase: { ...bisher, wegSeit: undefined } };
	}

	const ruhigster = ruhigsterBis(bisher, verlauf, jetzt);
	const shot = { ...bisher, ruhigster, wegSeit: undefined };
	if (jetzt.zehntel < hoechster - ANGESTOSSEN_ZEHNTEL) {
		if (!istRuhig(verlauf, jetzt, ruheMs, FERTIG_ZEHNTEL)) return { phase: shot };
		const stand = standNachStoss(shot, jetzt);
		return {
			phase: vonVorn(verlauf, jetzt),
			ereignis: abschliessen(shot, verlauf, stand, 'ruhe', jetzt.ms)
		};
	}

	gezaehlt.push(jetzt);
	const dazu = jetzt.zehntel - letzterBis(gezaehlt, jetzt.ms - ruheMs).zehntel;
	if (jetzt.ms - shot.ruheAb >= ruheMs && dazu <= FERTIG_ZEHNTEL) {
		return {
			phase: vonVorn(verlauf, jetzt),
			ereignis: abschliessen(shot, verlauf, letzter, 'ruhe', jetzt.ms)
		};
	}
	return { phase: { ...shot, letzter: jetzt, hoechster: Math.max(hoechster, jetzt.zehntel) } };
}

function ruhigsterBis({ ruhigster }: Laeuft, verlauf: Punkt[], jetzt: Punkt): Punkt | undefined {
	const istHoechster = !ruhigster || jetzt.zehntel >= ruhigster.zehntel;
	return istHoechster && istRuhig(verlauf, jetzt) ? jetzt : ruhigster;
}

function standVorWeg({ gezaehlt, ruhigster }: Laeuft, verlauf: Punkt[], um: number): Punkt {
	const gezaehlter = letzterBis(gezaehlt, um);
	if (!ruhigster || gezaehlter.ms - ruhigster.ms > EBEN_RUHIG_MS) return gezaehlter;
	const niedrigster = Math.min(ruhigster.zehntel, letzterBis(verlauf, um).zehntel);
	return niedrigster < gezaehlter.zehntel - ANGESTOSSEN_ZEHNTEL ? ruhigster : gezaehlter;
}

function standNachStoss({ letzter, ruhigster, nullpunkt }: Laeuft, jetzt: Punkt): Punkt {
	const lagHoeher = ruhigster && ruhigster.zehntel > jetzt.zehntel + FERTIG_ZEHNTEL;
	const stand = lagHoeher ? ruhigster : jetzt;
	const anteil = ((stand.zehntel - nullpunkt) * 100) / (letzter.zehntel - nullpunkt);
	return anteil < VERLOREN_UNTER_PROZENT ? letzter : stand;
}

function ohneStoss({ gezaehlt, ruheAb }: Laeuft, verlauf: Punkt[], stand: Punkt): Punkt[] {
	const istStoss = ({ zehntel }: Punkt) => zehntel > stand.zehntel + FERTIG_ZEHNTEL;
	const bisStand = gezaehlt.filter(({ ms }) => ms <= stand.ms);
	const erster = bisStand.find((punkt) => punkt.ms >= ruheAb && istStoss(punkt));
	if (!erster) return bisStand;
	const davor = bisStand.filter(({ ms }) => ms < erster.ms);
	const verlaufBisStand = verlauf.slice(0, verlauf.lastIndexOf(stand) + 1);
	const danach = verlaufBisStand.slice(verlaufBisStand.findLastIndex(istStoss) + 1);
	return [...davor, ...danach];
}

function vonVorn(verlauf: Punkt[], jetzt: Punkt, abgehoben?: Abgehoben): Wartet {
	const nullpunkt = istRuhig(verlauf, jetzt) ? jetzt.zehntel : undefined;
	return { art: 'wartet', nullpunkt, abgehoben };
}

function abschliessen(
	shot: Laeuft,
	verlauf: Punkt[],
	stand: Punkt,
	grund: 'ruhe' | 'tasseWeg',
	um: number
): Ereignis {
	const { nullpunkt, beginn } = shot;
	const ertrag = stand.zehntel - nullpunkt;
	if (ertrag < ZU_WENIG_ZEHNTEL) return { art: 'keinShot', um, grund: 'zuWenig' };
	const ende = endeFinden(ohneStoss(shot, verlauf, stand), stand, nullpunkt);
	const laufzeit = Math.round((ende - beginn) / 100) / 10;
	return { art: 'fertig', um, grund, beginn, ende, ertrag: ertrag / 10, laufzeit };
}

function endeFinden(gezaehlt: Punkt[], letzter: Punkt, nullpunkt: number): number {
	const ertrag = letzter.zehntel - nullpunkt;
	const erreicht = (punkt: Punkt, prozent: number) =>
		(punkt.zehntel - nullpunkt) * 100 >= ertrag * prozent;
	const von = gezaehlt.find((punkt) => erreicht(punkt, FLUSS_VON_PROZENT)) ?? letzter;
	const bis = gezaehlt.find((punkt) => erreicht(punkt, FLUSS_BIS_PROZENT)) ?? letzter;

	const flussZehntel = bis.zehntel - von.zehntel;
	const flussMs = bis.ms - von.ms;

	let danach = 0;
	for (const punkt of gezaehlt) {
		const dauer = Math.min(VERSIEGT_MS, letzter.ms - punkt.ms);
		if (dauer < VERSIEGT_MIN_MS) break;
		while (danach + 1 < gezaehlt.length && gezaehlt[danach + 1].ms <= punkt.ms + dauer) danach++;
		const dazu = gezaehlt[danach].zehntel - punkt.zehntel;
		const versiegt = dazu * 100 * flussMs < VERSIEGT_UNTER_PROZENT * flussZehntel * dauer;
		if (erreicht(punkt, FLUSS_BIS_PROZENT) && versiegt) return punkt.ms;
	}
	return letzter.ms;
}

function istRuhig(
	verlauf: Punkt[],
	jetzt: Punkt,
	dauer = RUHIG_MS,
	spielraum = RUHIG_ZEHNTEL
): boolean {
	const ab = jetzt.ms - dauer;
	const fenster = fensterAb(verlauf, ab);
	const gewichte = fenster.map(({ zehntel }) => zehntel);
	return (
		verlauf[0].ms <= ab &&
		fenster.every(({ ms, abstand }) => ms === ab || abstand <= LUECKE_MS) &&
		Math.max(...gewichte) - Math.min(...gewichte) <= spielraum
	);
}

function istZurueck({ shot, um }: Abgehoben, verlauf: Punkt[], jetzt: Punkt): boolean {
	return (
		jetzt.ms - um <= RUECKKEHR_MS &&
		Math.abs(jetzt.zehntel - shot.hoechster) <= RUECKKEHR_ZEHNTEL &&
		fensterAb(verlauf, jetzt.ms - RUECKKEHR_RUHIG_MS).every(
			({ zehntel }) => Math.abs(zehntel - jetzt.zehntel) <= RUECKKEHR_RUHIG_ZEHNTEL
		)
	);
}

function fensterAb(verlauf: Punkt[], ms: number): Punkt[] {
	return verlauf.slice(verlauf.findLastIndex((punkt) => punkt.ms < ms) + 1);
}
