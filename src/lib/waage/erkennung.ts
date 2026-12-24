export type Messpunkt = readonly [ms: number, gramm: number];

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

type Stoerung = 'sprung' | 'zuSchnell';

interface Punkt {
	ms: number;
	zehntel: number;
	abstand: number;
	springt: boolean;
}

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

const LUECKE_MS = 300;
const RUHIG_MS = 1000;
const RUHIG_ZEHNTEL = 2;
const TROPFEN_ZEHNTEL = 3;
const UNTER_NULL_ZEHNTEL = -10;
const SPRUNG_ZEHNTEL = 30;
const ZUGABE_MS_JE_ZEHNTEL = 10;
const ZU_SCHNELL_MS = 1000;
const ZU_SCHNELL_ZEHNTEL = 100;
const NACH_STOERUNG_MS = 1000;
const UNGESTOERT_MS = 2000;
const STEIGT_MS = 1000;
const STEIGT_ZEHNTEL = 1;
const SHOT_AB_ZEHNTEL = 10;
const SHOT_UNTER_ZEHNTEL = 800;
const TROEPFELT_MS = 15_000;
const ANGESTOSSEN_ZEHNTEL = 10;
const FERTIG_ZEHNTEL = 3;
const FERTIG_MS = 4000;
const FERTIG_FRUEH_MS = 10_000;
const FRUEH_UNTER_PROZENT = 80;
const WEG_MS = 1000;
const ERTRAG_VOR_WEG_MS = 1000;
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

export function erkennen(punkte: readonly Messpunkt[], zielmenge: number): Ereignis[] {
	const ereignisse: Ereignis[] = [];
	const verlauf: Punkt[] = [];
	let phase: Phase = { art: 'wartet' };
	for (const messpunkt of punkte) {
		const jetzt = punktLesen(messpunkt, verlauf.at(-1));
		verlauf.push(jetzt);
		if (phase.art !== 'laeuft' && phase.abgehoben && istZurueck(phase.abgehoben, verlauf, jetzt)) {
			const { shot } = phase.abgehoben;
			phase = { ...shot, hoechster: jetzt.zehntel, ruheAb: jetzt.ms, wegSeit: undefined };
			ereignisse.push({ art: 'weiter', um: jetzt.ms, beginn: shot.beginn });
		}
		const schritt = weitergehen(phase, verlauf, jetzt, zielmenge * 10);
		phase = schritt.phase;
		if (schritt.ereignis) ereignisse.push(schritt.ereignis);
	}
	return ereignisse;
}

function punktLesen([ms, gramm]: Messpunkt, vorher: Punkt | undefined): Punkt {
	const zehntel = Math.round(gramm * 10);
	if (!vorher) return { ms, zehntel, abstand: 0, springt: false };
	const abstand = ms - vorher.ms;
	const zugabe = abstand > LUECKE_MS ? abstand / ZUGABE_MS_JE_ZEHNTEL : 0;
	const springt = Math.abs(zehntel - vorher.zehntel) > SPRUNG_ZEHNTEL + zugabe;
	return { ms, zehntel, abstand, springt };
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

	const steigt = jetzt.zehntel - letzterBis(verlauf, jetzt.ms - STEIGT_MS).zehntel > STEIGT_ZEHNTEL;
	const wieShot = inTasse >= SHOT_AB_ZEHNTEL && inTasse < SHOT_UNTER_ZEHNTEL;
	if (ungestoert >= UNGESTOERT_MS && wieShot && steigt) {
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

function laufen(shot: Laeuft, verlauf: Punkt[], jetzt: Punkt, ziel: number): Schritt {
	const { gezaehlt, letzter, hoechster, nullpunkt } = shot;
	const inTasse = jetzt.zehntel - nullpunkt;
	if (inTasse < UNTER_NULL_ZEHNTEL) {
		const wegSeit = jetzt.abstand > LUECKE_MS ? jetzt.ms : (shot.wegSeit ?? jetzt.ms);
		if (jetzt.ms - wegSeit < WEG_MS) return { phase: { ...shot, wegSeit } };
		return {
			phase: vonVorn(verlauf, jetzt, { shot, um: jetzt.ms }),
			ereignis: abschliessen(
				shot,
				letzterBis(gezaehlt, wegSeit - ERTRAG_VOR_WEG_MS),
				'tasseWeg',
				jetzt.ms
			)
		};
	}

	const zugabe = (jetzt.ms - letzter.ms) / ZUGABE_MS_JE_ZEHNTEL;
	const springt = jetzt.zehntel - letzter.zehntel > SPRUNG_ZEHNTEL + zugabe;
	if (springt || jetzt.zehntel < hoechster - ANGESTOSSEN_ZEHNTEL) {
		return { phase: { ...shot, wegSeit: undefined } };
	}

	gezaehlt.push(jetzt);
	const ruheMs = inTasse * 100 >= ziel * FRUEH_UNTER_PROZENT ? FERTIG_MS : FERTIG_FRUEH_MS;
	const dazu = jetzt.zehntel - letzterBis(gezaehlt, jetzt.ms - ruheMs).zehntel;
	if (jetzt.ms - shot.ruheAb >= ruheMs && dazu <= FERTIG_ZEHNTEL) {
		return {
			phase: vonVorn(verlauf, jetzt),
			ereignis: abschliessen(shot, letzter, 'ruhe', jetzt.ms)
		};
	}
	return {
		phase: {
			...shot,
			letzter: jetzt,
			hoechster: Math.max(hoechster, jetzt.zehntel),
			wegSeit: undefined
		}
	};
}

function vonVorn(verlauf: Punkt[], jetzt: Punkt, abgehoben?: Abgehoben): Wartet {
	const nullpunkt = istRuhig(verlauf, jetzt) ? jetzt.zehntel : undefined;
	return { art: 'wartet', nullpunkt, abgehoben };
}

function abschliessen(
	{ gezaehlt, nullpunkt, beginn }: Laeuft,
	letzter: Punkt,
	grund: 'ruhe' | 'tasseWeg',
	um: number
): Ereignis {
	const ertrag = letzter.zehntel - nullpunkt;
	if (ertrag < ZU_WENIG_ZEHNTEL) return { art: 'keinShot', um, grund: 'zuWenig' };
	const ende = endeFinden(gezaehlt.slice(0, gezaehlt.lastIndexOf(letzter) + 1), letzter, nullpunkt);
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

function stoerungFinden(verlauf: Punkt[], jetzt: Punkt, ab: Punkt): Stoerung | undefined {
	if (jetzt.springt) return 'sprung';
	const vorher =
		verlauf.findLast((punkt) => punkt === ab || punkt.ms <= jetzt.ms - ZU_SCHNELL_MS) ?? ab;
	return jetzt.zehntel - vorher.zehntel > ZU_SCHNELL_ZEHNTEL ? 'zuSchnell' : undefined;
}

function istRuhig(verlauf: Punkt[], jetzt: Punkt): boolean {
	const ab = jetzt.ms - RUHIG_MS;
	const sekunde = fensterAb(verlauf, ab);
	const gewichte = sekunde.map(({ zehntel }) => zehntel);
	return (
		verlauf[0].ms <= ab &&
		sekunde.every(({ ms, abstand }) => ms === ab || abstand <= LUECKE_MS) &&
		Math.max(...gewichte) - Math.min(...gewichte) <= RUHIG_ZEHNTEL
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

function letzterBis(punkte: Punkt[], ms: number): Punkt {
	return punkte.findLast((punkt) => punkt.ms <= ms) ?? punkte[0];
}
