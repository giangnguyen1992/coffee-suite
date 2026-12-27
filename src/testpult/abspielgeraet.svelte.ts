import { echteQuelle } from '#lib/waage/quelle.ts';
import type { Waage } from '#lib/waage/waage.svelte.ts';
import { kurveSchema } from '../simulierte-waage/kurvendatei';
import { simulierteWaage, type SimulierteWaage } from '../simulierte-waage/simulierteWaage.svelte';

export type Vorgabe = { kurve: string; tempo: 1 | 10; mitFlag: boolean };

type Laufend = Vorgabe & { zielmenge: number; simulierteWaage: SimulierteWaage };
type Ladevorgang = { status: 'laedt' | 'gescheitert'; kurve: string };

const DATEIEN = new Map(
	Object.entries(import.meta.glob('../lib/waage/kurven/*.json', { import: 'default' })).map(
		([pfad, laden]) => [pfad.replace(/^.*\/|\.json$/g, ''), laden]
	)
);

export const KURVEN = [...DATEIEN.keys()];

const abspielgeraete = new WeakMap<Waage, ReturnType<typeof abspielgeraetErzeugen>>();

export function abspielgeraetVon(waage: Waage) {
	const abspielgeraet = abspielgeraete.get(waage) ?? abspielgeraetErzeugen(waage);
	abspielgeraete.set(waage, abspielgeraet);
	return abspielgeraet;
}

function abspielgeraetErzeugen(waage: Waage) {
	let laufend = $state.raw<Laufend>();
	let ladevorgang = $state.raw<Ladevorgang>();

	return {
		get laufend() {
			return laufend;
		},
		get ladevorgang() {
			return ladevorgang;
		},
		async abspielen(vorgabe: Vorgabe) {
			const { kurve, tempo, mitFlag } = vorgabe;
			const dieser: Ladevorgang = { status: 'laedt', kurve };
			ladevorgang = dieser;
			let inhalt: unknown;
			try {
				inhalt = await DATEIEN.get(kurve)?.();
			} catch {
				if (ladevorgang === dieser) ladevorgang = { status: 'gescheitert', kurve };
				return;
			}
			if (ladevorgang !== dieser) return;
			const { punkte, zielmenge } = kurveSchema.parse(inhalt);
			const neue = simulierteWaage({
				punkte: punkte.map(([ms, gramm]) => [ms, gramm]),
				tempo,
				mitFlag
			});
			waage.anschliessen(neue.quelle);
			laufend?.simulierteWaage.beenden();
			laufend = { kurve, tempo, mitFlag, zielmenge, simulierteWaage: neue };
			ladevorgang = undefined;
		},
		anhalten() {
			ladevorgang = undefined;
			if (!laufend) return;
			waage.anschliessen(echteQuelle());
			laufend.simulierteWaage.beenden();
			laufend = undefined;
		}
	};
}
