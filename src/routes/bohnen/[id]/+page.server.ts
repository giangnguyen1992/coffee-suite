import { error } from '@sveltejs/kit';
import * as bohnenkatalog from '#lib/server/bohnenkatalog/index.ts';
import { kaufzeilenVon } from '#lib/server/zeugnisstand.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const { bohne, ...stand } = bohnenkatalog.kartenstand(Number(params.id));
	if (!bohne) error(404);
	return { bohne, ...stand, kaufzeilen: kaufzeilenVon(bohne.id) };
};
