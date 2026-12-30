import { albumPostcards } from '#lib/server/beanCatalog/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ postkarten: albumPostcards });
