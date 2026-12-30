import { istGrossregion, landname } from '#lib/laender.ts';
import type { GrowingRegion } from '../growingRegions';
import drawn from '../outlines.json';
import africa from './africa.json';
import america from './america.json';
import asiaAndPacific from './asia-and-pacific.json';

type Sourced = { text: string; sources: string[] };
type Shares = { arabica: number; robusta: number; other?: number };
type Taste = { text: string; radarChart: RadarChart; isRough?: boolean };
type CountryGuide = {
	tagline: Sourced;
	species?: Shares & { sources: string[] };
	taste: Taste & { sources: string[] };
	growingRegions: { entries: GrowingRegion[]; sources: string[] };
	curios: (Sourced & { headline: string })[];
};

export type RadarChart = {
	chocolaty: number;
	sweetness: number;
	fruity: number;
	acidity: number;
	bitterness: number;
	body: number;
};
export type Postcard = {
	name: string;
	outline: string | null;
	tagline: string;
	species?: Shares;
	taste: Taste;
	curios: { headline: string; text: string }[];
};
type Postcards = Partial<Record<string, Postcard>>;

const HAWAII = { name: 'Hawaii', outline: drawn['US-HI'] };
const outlines: Partial<Record<string, string>> = drawn;

export const countryGuide: Record<string, CountryGuide> = {
	...america,
	...africa,
	...asiaAndPacific
};

export const postcards: Postcards = printPostcards(
	Object.keys(countryGuide),
	(country) => outlines[country] ?? null
);

export const albumPostcards: Postcards = printPostcards(
	Object.keys(countryGuide).filter((id) => !istGrossregion(id)),
	() => null
);

function printPostcards(ids: string[], outlineOf: (id: string) => string | null): Postcards {
	return Object.fromEntries(
		ids.map((id) => {
			const { tagline, species, taste, curios } = countryGuide[id];
			const motif = { name: landname(id), outline: outlineOf(id) };
			return [
				id,
				{
					...(id === 'US' ? HAWAII : motif),
					tagline: tagline.text,
					species: species && withoutSources(species),
					taste: withoutSources(taste),
					curios: curios.map(withoutSources)
				}
			];
		})
	);
}

function withoutSources<Entry extends { sources: string[] }>(entry: Entry): Omit<Entry, 'sources'> {
	const { sources: _, ...shown } = entry;
	return shown;
}
