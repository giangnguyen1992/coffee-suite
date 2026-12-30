import { comparable } from './details';

export type GrowingRegion = {
	name: string;
	point?: number[];
	source?: string;
	aliases?: string[];
	near?: string[];
};

export function recognizeGrowingRegions(region: string, growingRegions: GrowingRegion[]): string[] {
	const spellings = growingRegions
		.flatMap((growingRegion) =>
			[growingRegion.name, ...(growingRegion.aliases ?? [])].map((spelling) => ({
				growingRegion,
				wanted: wholeWords(spelling)
			}))
		)
		.toSorted((a, b) => b.wanted.length - a.wanted.length);

	let rest = wholeWords(region);
	const found = new Set<string>();
	for (const { growingRegion, wanted } of spellings) {
		if (!rest.includes(wanted)) continue;
		rest = rest.replaceAll(wanted, ' | ');
		for (const name of namesWithBush(growingRegion)) found.add(name);
	}
	return growingRegions.flatMap(({ name }) => (found.has(name) ? [name] : []));
}

function namesWithBush({ name, point, near = [] }: GrowingRegion): string[] {
	return point ? [name] : near;
}

function wholeWords(text: string): string {
	const words = comparable(text)
		.normalize('NFD')
		.replace(/[\p{M}'’‘ʻʼʾʿ`´]/gu, '')
		.replaceAll('đ', 'd')
		.match(/[\p{L}\p{N}]+/gu);
	return ` ${words?.join(' ') ?? ''} `;
}
