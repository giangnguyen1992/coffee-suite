import type { Messpunkt } from '#lib/waage/erkennung.ts';

export type Kurvenpunkt = [ms: number, zehntelgramm: number];

const VOR_DEM_TROPFEN_MS = 10_000;

export function kurveZuschneiden(punkte: readonly Messpunkt[], beginn: number): Kurvenpunkt[] {
	const gespeicherte = punkte.filter(([ms]) => ms >= beginn - VOR_DEM_TROPFEN_MS);
	const anfang = gespeicherte[0]?.[0] ?? 0;
	return gespeicherte.map(([ms, gramm]) => [Math.round(ms - anfang), Math.round(gramm * 10)]);
}

export function kurveInGramm(kurve: readonly Kurvenpunkt[]): Messpunkt[] {
	return kurve.map(([ms, zehntelgramm]) => [ms, zehntelgramm / 10]);
}
