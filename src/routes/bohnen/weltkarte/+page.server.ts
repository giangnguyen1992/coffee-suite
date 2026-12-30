import { landmass, postcards } from '#lib/server/beanCatalog/index.ts';
import * as rezeptbuch from '#lib/server/rezeptbuch/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({
	landmasse: landmass,
	postkarten: postcards,
	figuren: rezeptbuch.ueberblick().flatMap(({ figur }) => figur ?? [])
});
