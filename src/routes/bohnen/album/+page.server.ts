import { postkartenImAlbum } from '#lib/server/bohnenkatalog/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => ({ postkarten: postkartenImAlbum });
