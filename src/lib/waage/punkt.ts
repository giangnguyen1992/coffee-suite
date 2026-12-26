export type Messpunkt = readonly [ms: number, gramm: number];
export type Stoerung = 'sprung' | 'zuSchnell';

export interface Punkt {
	ms: number;
	zehntel: number;
	abstand: number;
	springt: boolean;
}

export const LUECKE_MS = 300;
export const SPRUNG_ZEHNTEL = 30;
export const ZUGABE_MS_JE_ZEHNTEL = 10;
export const STEIGT_MS = 1000;
const STEIGT_ZEHNTEL = 1;
export const ANGESTOSSEN_ZEHNTEL = 10;
const ZU_SCHNELL_MS = 1000;
const ZU_SCHNELL_ZEHNTEL = 100;

export function punktLesen([ms, gramm]: Messpunkt, vorher: Punkt | undefined): Punkt {
	const zehntel = Math.round(gramm * 10);
	if (!vorher) return { ms, zehntel, abstand: 0, springt: false };
	const abstand = ms - vorher.ms;
	const zugabe = abstand > LUECKE_MS ? abstand / ZUGABE_MS_JE_ZEHNTEL : 0;
	const springt = Math.abs(zehntel - vorher.zehntel) > SPRUNG_ZEHNTEL + zugabe;
	return { ms, zehntel, abstand, springt };
}

export function stoerungFinden(verlauf: Punkt[], jetzt: Punkt, ab: Punkt): Stoerung | undefined {
	if (jetzt.springt) return 'sprung';
	const vorher =
		verlauf.findLast((punkt) => punkt === ab || punkt.ms <= jetzt.ms - ZU_SCHNELL_MS) ?? ab;
	return jetzt.zehntel - vorher.zehntel > ZU_SCHNELL_ZEHNTEL ? 'zuSchnell' : undefined;
}

export function steigt(verlauf: Punkt[], jetzt: Punkt): boolean {
	return jetzt.zehntel - letzterBis(verlauf, jetzt.ms - STEIGT_MS).zehntel > STEIGT_ZEHNTEL;
}

export function letzterBis(punkte: Punkt[], ms: number): Punkt {
	return punkte.findLast((punkt) => punkt.ms <= ms) ?? punkte[0];
}
