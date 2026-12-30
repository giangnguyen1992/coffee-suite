import { GROSSREGIONEN, type Grossregion } from '#lib/laender.ts';
import { kaffeelaender, offeneZuerst } from './album';
import { anbauregionenErkennen } from './growingRegions';
import { landeskunde } from './countryGuide';
import type { Gefundene } from './search';
import gezeichnete from './worldMap.json';

type Stelle = { x: number; y: number };
type Gezeichnet = {
	flaeche: string | null;
	kleineInseln?: string;
	stelle: Stelle;
	kasten: { links: number; oben: number; rechts: number; unten: number };
};

const FLOSSLAGEN: Record<Grossregion, Pick<Gezeichnet, 'stelle' | 'kasten'>> = {
	mittelamerika: {
		stelle: { x: 164, y: 236 },
		kasten: { links: 130, oben: 154, rechts: 262, unten: 240 }
	},
	suedamerika: {
		stelle: { x: 200, y: 296 },
		kasten: { links: 165, oben: 218, rechts: 375, unten: 430 }
	},
	afrika: {
		stelle: { x: 436, y: 148 },
		kasten: { links: 402, oben: 100, rechts: 612, unten: 372 }
	},
	'asien-pazifik': {
		stelle: { x: 850, y: 212 },
		kasten: { links: 586, oben: 88, rechts: 903, unten: 295 }
	}
};

const laender: Partial<Record<string, Gezeichnet>> = gezeichnete.laender;
const stellenDerAnbauregionen: Partial<Record<string, Partial<Record<string, Stelle>>>> =
	gezeichnete.anbauregionen;

export const landmasse = gezeichnete.landmasse;

export type Ort = ReturnType<typeof weltkarte>['orte'][number];

export function weltkarte() {
	const alle = offeneZuerst();
	return {
		orte: kaffeelaender(alle).map((kaffeeland) => ({
			...kaffeeland,
			...ortVon(kaffeeland.land),
			anbauregionen: anbauregionenIn(kaffeeland.land, kaffeeland.bohnen)
		})),
		treibgut: alle.filter(({ herkunft }) => herkunft.length === 0),
		floesse: GROSSREGIONEN.map(({ grossregion }) => ({
			land: grossregion,
			erdteil: null,
			flaeche: null,
			anbauregionen: [],
			bohnen: alle.filter(({ herkunft }) => herkunft.includes(grossregion)),
			...FLOSSLAGEN[grossregion]
		})).filter(({ bohnen }) => bohnen.length > 0)
	};
}

function ortVon(land: string): Gezeichnet {
	const gezeichnet = laender[land];
	if (!gezeichnet) throw new Error(`${land} fehlt auf der Weltkarte`);
	return gezeichnet;
}

function anbauregionenIn(land: string, bohnen: Gefundene[]) {
	const { eintraege } = landeskunde[land]?.anbauregionen ?? { eintraege: [] };
	const genannteJeBohne = bohnen.map(({ region }) =>
		anbauregionenErkennen(region ?? '', eintraege)
	);
	const genannte = new Set(genannteJeBohne.flat());
	const alleTragen = genannteJeBohne.some((namen) => namen.length === 0);
	return eintraege
		.flatMap(({ name }) => {
			const stelle = stellenDerAnbauregionen[land]?.[name];
			const istGenannt = genannte.has(name);
			return stelle ? [{ name, stelle, istGenannt, traegtKirschen: alleTragen || istGenannt }] : [];
		})
		.toSorted((a, b) => Number(b.istGenannt) - Number(a.istGenannt));
}
