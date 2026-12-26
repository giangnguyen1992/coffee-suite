import { bohne } from '#lib/server/bohnenkatalog/index.ts';
import { ueberblick } from '#lib/server/rezeptbuch/index.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ url: { searchParams } }) => {
	const bohneId = Number(searchParams.get('bohne') ?? NaN);
	const gesuchte = bohne(bohneId);
	return {
		personen: ueberblick().map(({ kuerzel, name, figur }) => ({ kuerzel, name, figur })),
		bohne: gesuchte ? { id: bohneId, name: gesuchte.name } : undefined
	};
};
