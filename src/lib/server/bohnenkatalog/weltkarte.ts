import { kaffeelaender, offeneZuerst } from './album';
import gezeichnete from './weltkarte.json';

type Gezeichnet = {
	flaeche: string | null;
	stelle: { x: number; y: number };
	kasten: { links: number; oben: number; rechts: number; unten: number };
};

const laender: Partial<Record<string, Gezeichnet>> = gezeichnete.laender;

export const landmasse = gezeichnete.landmasse;

export type Ort = ReturnType<typeof weltkarte>['orte'][number];

export function weltkarte() {
	const alle = offeneZuerst();
	return {
		orte: kaffeelaender(alle).map((kaffeeland) => ({ ...kaffeeland, ...ortVon(kaffeeland.land) })),
		treibgut: alle.filter(({ herkunft }) => herkunft.length === 0)
	};
}

function ortVon(land: string): Gezeichnet {
	const gezeichnet = laender[land];
	if (!gezeichnet) throw new Error(`${land} fehlt auf der Weltkarte`);
	return gezeichnet;
}
