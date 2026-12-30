import { GROSSREGIONEN, type Grossregion } from '#lib/laender.ts';
import { coffeeCountries, openFirst } from './album';
import { countryGuide } from './countryGuide';
import { recognizeGrowingRegions } from './growingRegions';
import type { FoundBean } from './search';
import drawn from './worldMap.json';

type Position = { x: number; y: number };
type Drawing = {
	shape: string | null;
	smallIslands?: string;
	position: Position;
	box: { left: number; top: number; right: number; bottom: number };
};

const RAFT_PLACEMENTS: Record<Grossregion, Pick<Drawing, 'position' | 'box'>> = {
	mittelamerika: {
		position: { x: 164, y: 236 },
		box: { left: 130, top: 154, right: 262, bottom: 240 }
	},
	suedamerika: {
		position: { x: 200, y: 296 },
		box: { left: 165, top: 218, right: 375, bottom: 430 }
	},
	afrika: {
		position: { x: 436, y: 148 },
		box: { left: 402, top: 100, right: 612, bottom: 372 }
	},
	'asien-pazifik': {
		position: { x: 850, y: 212 },
		box: { left: 586, top: 88, right: 903, bottom: 295 }
	}
};

const countries: Partial<Record<string, Drawing>> = drawn.countries;
const growingRegionPositions: Partial<Record<string, Partial<Record<string, Position>>>> =
	drawn.growingRegions;

export const landmass = drawn.landmass;

export type MapSpot = ReturnType<typeof worldMap>['spots'][number];

export function worldMap() {
	const all = openFirst();
	return {
		spots: coffeeCountries(all).map((coffeeCountry) => ({
			...coffeeCountry,
			...spotOf(coffeeCountry.country),
			growingRegions: growingRegionsIn(coffeeCountry.country, coffeeCountry.beans)
		})),
		flotsam: all.filter(({ origin }) => origin.length === 0),
		rafts: GROSSREGIONEN.map(({ grossregion: macroRegion }) => ({
			country: macroRegion,
			countryGroup: null,
			shape: null,
			growingRegions: [],
			beans: all.filter(({ origin }) => origin.includes(macroRegion)),
			...RAFT_PLACEMENTS[macroRegion]
		})).filter(({ beans }) => beans.length > 0)
	};
}

function spotOf(country: string): Drawing {
	const drawing = countries[country];
	if (!drawing) throw new Error(`${country} is missing on the world map`);
	return drawing;
}

function growingRegionsIn(country: string, beans: FoundBean[]) {
	const { entries } = countryGuide[country]?.growingRegions ?? { entries: [] };
	const namedPerBean = beans.map(({ region }) => recognizeGrowingRegions(region ?? '', entries));
	const named = new Set(namedPerBean.flat());
	const allHaveCherries = namedPerBean.some((names) => names.length === 0);
	return entries
		.flatMap(({ name }) => {
			const position = growingRegionPositions[country]?.[name];
			const isNamed = named.has(name);
			return position ? [{ name, position, isNamed, hasCherries: allHaveCherries || isNamed }] : [];
		})
		.toSorted((a, b) => Number(b.isNamed) - Number(a.isNamed));
}
