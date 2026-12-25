import { endeVon, type Messreihe } from './messreihe.ts';

const NACHLAUF_MS = 250;
const AUFHOLEN_JE_MS = 0.0012;
const HOECHSTENS_SCHNELLER = 2;
const HOECHSTENS_LANGSAMER = -0.5;

export function anfangFuer(reihe: Messreihe): number {
	return Math.max(0, endeVon(reihe).ms - NACHLAUF_MS);
}

export function weiterruecken(ms: number, reihe: Messreihe, vergangenMs: number): number {
	const ende = endeVon(reihe).ms;
	const rueckstand = (ende - NACHLAUF_MS - ms) * AUFHOLEN_JE_MS;
	const eile = Math.max(HOECHSTENS_LANGSAMER, Math.min(HOECHSTENS_SCHNELLER, rueckstand));
	return Math.min(ende, ms + vergangenMs * (1 + eile));
}
