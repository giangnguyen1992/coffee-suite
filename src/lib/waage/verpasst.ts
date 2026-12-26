import { ANGESTOSSEN_ZEHNTEL, STEIGT_MS, steigt, stoerungFinden, type Punkt } from './punkt.ts';

export interface Steigen {
	ab: Punkt;
	hoechster: number;
}

const FLIESST_MS = 3000;
const FLIESST_ZEHNTEL = 80;

export function neuesSteigen(ab: Punkt): Steigen {
	return { ab, hoechster: ab.zehntel };
}

export function steigenVerfolgen(
	{ ab, hoechster }: Steigen,
	verlauf: Punkt[],
	jetzt: Punkt
): Steigen {
	const steht = jetzt.ms - ab.ms >= STEIGT_MS && !steigt(verlauf, jetzt);
	const faellt = jetzt.zehntel < hoechster - ANGESTOSSEN_ZEHNTEL;
	const beginntNeu =
		steht || faellt || jetzt.zehntel <= ab.zehntel || stoerungFinden(verlauf, jetzt, ab);
	if (beginntNeu) return neuesSteigen(jetzt);
	return { ab, hoechster: Math.max(hoechster, jetzt.zehntel) };
}

export function fliesstSeit({ ab }: Steigen, jetzt: Punkt): number | undefined {
	const fliesst = jetzt.ms - ab.ms >= FLIESST_MS && jetzt.zehntel - ab.zehntel >= FLIESST_ZEHNTEL;
	return fliesst ? ab.ms : undefined;
}
