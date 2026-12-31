import { landmasse, postkarten } from '#lib/server/bohnenkatalog/index.ts';
import * as rezeptbuch from '#lib/server/rezeptbuch/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	landmasse,
	postkarten,
	figuren: rezeptbuch.ueberblick().flatMap(({ figur }) => figur ?? [])
});
