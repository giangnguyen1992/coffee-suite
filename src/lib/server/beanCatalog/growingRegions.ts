import { vergleichbar } from './details';

export type Anbauregion = {
	name: string;
	punkt?: number[];
	quelle?: string;
	auch?: string[];
	bei?: string[];
};

export function anbauregionenErkennen(region: string, anbauregionen: Anbauregion[]): string[] {
	const schreibweisen = anbauregionen
		.flatMap((anbauregion) =>
			[anbauregion.name, ...(anbauregion.auch ?? [])].map((schreibweise) => ({
				anbauregion,
				gesucht: ganzeWoerter(schreibweise)
			}))
		)
		.toSorted((a, b) => b.gesucht.length - a.gesucht.length);

	let rest = ganzeWoerter(region);
	const gefundene = new Set<string>();
	for (const { anbauregion, gesucht } of schreibweisen) {
		if (!rest.includes(gesucht)) continue;
		rest = rest.replaceAll(gesucht, ' | ');
		for (const name of mitStrauch(anbauregion)) gefundene.add(name);
	}
	return anbauregionen.flatMap(({ name }) => (gefundene.has(name) ? [name] : []));
}

function mitStrauch({ name, punkt, bei = [] }: Anbauregion): string[] {
	return punkt ? [name] : bei;
}

function ganzeWoerter(text: string): string {
	const woerter = vergleichbar(text)
		.normalize('NFD')
		.replace(/[\p{M}'’‘ʻʼʾʿ`´]/gu, '')
		.replaceAll('đ', 'd')
		.match(/[\p{L}\p{N}]+/gu);
	return ` ${woerter?.join(' ') ?? ''} `;
}
