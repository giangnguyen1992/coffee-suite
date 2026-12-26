import {
	punktLesen,
	SPRUNG_ZEHNTEL,
	ZUGABE_MS_JE_ZEHNTEL,
	type Messpunkt,
	type Punkt
} from '#lib/waage/punkt.ts';

export type Mengenhinweis = 'waage-auf-null' | 'tasse-mitgewogen';

const FALL_ZEHNTEL = 10;
const NULL_VON_ZEHNTEL = -3;
const NULL_BIS_ZEHNTEL = 10;
const FLIESST_WEITER_ZEHNTEL = 20;
const KAFFEE_JE_MESSWERT_ZEHNTEL = 15;
const KAFFEE_MS_JE_ZEHNTEL = 20;
const TASSE_KOMMT_MS = 2000;
const WACKELT_MS = 2000;

export function mengenhinweis(
	punkte: readonly Messpunkt[],
	beginn: number
): Mengenhinweis | undefined {
	const verlauf: Punkt[] = [];
	for (const messpunkt of punkte) verlauf.push(punktLesen(messpunkt, verlauf.at(-1)));
	const abTropfen = verlauf
		.map((punkt, stelle) => ({
			...punkt,
			dazu: punkt.zehntel - (verlauf[stelle - 1] ?? punkt).zehntel
		}))
		.filter(({ ms }) => ms >= beginn);

	const sprangAufNull = abTropfen.some(({ ms, zehntel, dazu }, stelle) => {
		const istNull = zehntel >= NULL_VON_ZEHNTEL && zehntel <= NULL_BIS_ZEHNTEL;
		if (!istNull || dazu > -FALL_ZEHNTEL || fremdesBis(ms + WACKELT_MS).dazu > -FALL_ZEHNTEL)
			return false;
		const danach = abTropfen.slice(stelle + 1);
		const sprung = danach.findIndex(({ springt }) => springt);
		const ungestoert = sprung < 0 ? danach : danach.slice(0, sprung);
		return ungestoert.some((punkt) => punkt.zehntel - zehntel >= FLIESST_WEITER_ZEHNTEL);
	});
	if (sprangAufNull) return 'waage-auf-null';

	const kamTasse = abTropfen.some(({ ms, dazu, springt }) => {
		if (ms > beginn + TASSE_KOMMT_MS || !springt || dazu < 0) return false;
		const fremdes = fremdesBis(ms + WACKELT_MS);
		return fremdes.dazu - fremdes.ms / KAFFEE_MS_JE_ZEHNTEL > SPRUNG_ZEHNTEL;
	});
	if (kamTasse) return 'tasse-mitgewogen';

	function fremdesBis(ende: number): { ms: number; dazu: number } {
		const fremde = abTropfen.filter(({ ms, abstand, dazu }) => {
			const kaffee = Math.max(KAFFEE_JE_MESSWERT_ZEHNTEL, abstand / ZUGABE_MS_JE_ZEHNTEL);
			return ms <= ende && (dazu < 0 || dazu > kaffee);
		});
		return {
			ms: fremde.reduce((summe, { abstand }) => summe + abstand, 0),
			dazu: fremde.reduce((summe, { dazu }) => summe + dazu, 0)
		};
	}
}
