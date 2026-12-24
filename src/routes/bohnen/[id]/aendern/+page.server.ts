import { error } from '@sveltejs/kit';
import * as bohnenkatalog from '#lib/server/bohnenkatalog/index.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const id = Number(params.id);
	const bohne = bohnenkatalog.bohne(id);
	if (!bohne) error(404);
	return { bohne: { ...bohne, id } };
};
