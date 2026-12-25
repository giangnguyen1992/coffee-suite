import { landmasse } from '#lib/server/bohnenkatalog/index.ts';
import * as rezeptbuch from '#lib/server/rezeptbuch/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	landmasse,
	figuren: rezeptbuch.ueberblick().flatMap(({ figur }) => figur ?? [])
});
