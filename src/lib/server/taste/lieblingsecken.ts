import { liegenNahBeieinander } from '#lib/geschmackssaetze.ts';
import type { Kaufurteil, Stelle } from './zeugnis';

type Bohne = { bohneId: number; stelle: Stelle; kaufurteil: Kaufurteil };

export function lieblingseckenFinden(bohnen: Bohne[]): number[][] {
	const offene = new Set(
		bohnen
			.filter(({ kaufurteil }) => kaufurteil === 'immer-wieder')
			.sort((a, b) => a.bohneId - b.bohneId)
	);
	const ecken: number[][] = [];
	for (const erste of offene) {
		const ecke = new Set([erste]);
		for (const eine of ecke) {
			const nahe = [...offene].filter((andere) => andere !== eine && istNah(eine, andere));
			for (const andere of nahe) {
				if (nahe.some((dritte) => dritte !== andere && istNah(andere, dritte))) ecke.add(andere);
			}
		}
		if (ecke.size < 3) continue;
		ecken.push([...ecke].map(({ bohneId }) => bohneId).sort((a, b) => a - b));
		for (const eine of ecke) offene.delete(eine);
	}
	return ecken.sort((a, b) => b.length - a.length);
}

function istNah(eine: Bohne, andere: Bohne): boolean {
	return liegenNahBeieinander(eine.stelle, andere.stelle);
}
