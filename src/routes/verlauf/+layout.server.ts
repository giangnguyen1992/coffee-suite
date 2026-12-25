import { ueberblick } from '#lib/server/rezeptbuch/index.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = () => ({
	personen: ueberblick().map(({ kuerzel, name, figur }) => ({ kuerzel, name, figur }))
});
