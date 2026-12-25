import type { Druckverlauf } from '#lib/server/rezeptbuch/index.ts';

export type Druckplan = readonly [Planpunkt, ...Planpunkt[]];
type Planpunkt = readonly [sekunde: number, bar: number];

export const PLAN_VOR_TROPFEN = 8;

export function druckplan({ vorbruehen, stufen, abfall }: Druckverlauf): Druckplan {
	const phasen = vorbruehen ? [vorbruehen, ...stufen] : stufen;
	const plan: [Planpunkt, ...Planpunkt[]] = [[0, phasen[0]?.druck ?? 0]];
	let sekunde = 0;
	for (const { druck, dauer } of phasen) {
		plan.push([sekunde, druck], [sekunde + dauer, druck]);
		sekunde += dauer;
	}
	if (abfall) plan.push([sekunde + abfall.dauer, abfall.druck]);
	return plan;
}

export function druckBei(plan: Druckplan, sekunde: number): number {
	const stelle = plan.findLastIndex(([ab]) => ab <= sekunde);
	const [ab, druck] = plan[stelle] ?? plan[0];
	const [bis, danach] = plan[stelle + 1] ?? [ab, druck];
	return bis === ab ? druck : druck + ((danach - druck) * (sekunde - ab)) / (bis - ab);
}
