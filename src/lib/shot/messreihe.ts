import { erkennen, type Messpunkt } from '#lib/waage/erkennung.ts';
import { kurveInGramm, type Kurvenpunkt } from './kurve.ts';
import { letzterFertiger, type FertigerShot, type Shotstand } from './shotstand.ts';

export type Messwert = { ms: number; gramm: number; fluss: number };
export type Messreihe = readonly [Messwert, ...Messwert[]];

const SPRUNG_GRAMM = 3;
const HOECHSTENS_JE_SEKUNDE = 8;
const ANGESTOSSEN_GRAMM = 1;
const FLUSS_MS = 600;

export function messreihe(
	punkte: readonly Messpunkt[],
	{ beginn, abschnitte }: Pick<Shotstand, 'beginn' | 'abschnitte'>
): Messreihe {
	const reihe: [Messwert, ...Messwert[]] = [{ ms: 0, gramm: 0, fluss: 0 }];
	let stelle = 0;
	let hoechster = 0;
	for (const [um, gewicht] of punkte) {
		if (um < beginn) continue;
		const bisherige = stelle;
		while ((abschnitte[stelle + 1]?.ab ?? Infinity) <= um) stelle++;
		const { nullpunkt, bisher } = abschnitte[stelle] ?? abschnitte[0];
		const gramm = gewicht - nullpunkt + bisher;
		const ms = um - beginn;
		const seitLetztem = (ms - endeVon(reihe).ms) / 1000;
		const springt = gramm - hoechster > Math.max(SPRUNG_GRAMM, HOECHSTENS_JE_SEKUNDE * seitLetztem);
		if (stelle > bisherige) hoechster = gramm;
		else if (springt || gramm < hoechster - ANGESTOSSEN_GRAMM) continue;
		hoechster = Math.max(hoechster, gramm);
		const davor = reihe.findLast((messwert) => messwert.ms <= ms - FLUSS_MS) ?? reihe[0];
		const fluss = Math.max(0, (hoechster - davor.gramm) / Math.max(0.1, (ms - davor.ms) / 1000));
		reihe.push({ ms, gramm: hoechster, fluss });
	}
	return reihe;
}

export function fertigeReihe(punkte: readonly Messpunkt[], shot: FertigerShot): Messreihe {
	const { um, ertrag, laufzeit } = shot;
	const reihe = messreihe(
		punkte.filter(([ms]) => ms <= um),
		shot
	);
	for (const wert of reihe) {
		const istZuEnde = wert.ms >= laufzeit * 1000 || wert === endeVon(reihe);
		wert.gramm = istZuEnde ? ertrag : Math.min(wert.gramm, ertrag);
	}
	return reihe;
}

export function vergleichsreihe(
	kurve: readonly Kurvenpunkt[],
	zielmenge: number
): Messreihe | undefined {
	const punkte = kurveInGramm(kurve);
	const shot = letzterFertiger(erkennen(punkte, zielmenge));
	if (!shot) return undefined;
	const ende = shot.beginn + shot.laufzeit * 1000;
	return fertigeReihe(
		punkte.filter(([ms]) => ms <= ende),
		shot
	);
}

export function ohneAnlaufzacke([erster, ...weitere]: Messreihe): Messreihe {
	const berichtigen = (messwert: Messwert) =>
		messwert.ms < FLUSS_MS ? { ...messwert, fluss: (messwert.gramm * 1000) / FLUSS_MS } : messwert;
	return [erster, ...weitere.map(berichtigen)];
}

export function endeVon(reihe: Messreihe): Messwert {
	return reihe.at(-1) ?? reihe[0];
}

export function wertBei(reihe: Messreihe, ms: number): Messwert {
	let davor = 0;
	let danach = reihe.length - 1;
	while (danach - davor > 1) {
		const mitte = (davor + danach) >> 1;
		if ((reihe[mitte]?.ms ?? 0) <= ms) davor = mitte;
		else danach = mitte;
	}
	const a = reihe[davor] ?? reihe[0];
	const b = reihe[danach] ?? a;
	if (ms <= a.ms || b.ms === a.ms) return a;
	const anteil = Math.min(1, (ms - a.ms) / (b.ms - a.ms));
	return {
		ms,
		gramm: a.gramm + (b.gramm - a.gramm) * anteil,
		fluss: a.fluss + (b.fluss - a.fluss) * anteil
	};
}
