import { liegenNahBeieinander } from '#lib/geschmackssaetze.ts';
import type { Position, RebuyVerdict } from './review';

type Bean = { beanId: number; position: Position; rebuyVerdict: RebuyVerdict };

export function findFavoriteCorners(beans: Bean[]): number[][] {
	const remaining = new Set(
		beans
			.filter(({ rebuyVerdict }) => rebuyVerdict === 'immer-wieder')
			.sort((a, b) => a.beanId - b.beanId)
	);
	const corners: number[][] = [];
	for (const first of remaining) {
		const corner = new Set([first]);
		for (const one of corner) {
			const near = [...remaining].filter((other) => other !== one && isNear(one, other));
			for (const other of near) {
				if (near.some((third) => third !== other && isNear(other, third))) corner.add(other);
			}
		}
		if (corner.size < 3) continue;
		corners.push([...corner].map(({ beanId }) => beanId).sort((a, b) => a - b));
		for (const one of corner) remaining.delete(one);
	}
	return corners.sort((a, b) => b.length - a.length);
}

function isNear(one: Bean, other: Bean): boolean {
	return liegenNahBeieinander(one.position, other.position);
}
