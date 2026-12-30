import { error } from '@sveltejs/kit';
import * as beanCatalog from '#lib/server/beanCatalog/index.ts';
import { kaufzeilenVon } from '#lib/server/zeugnisstand.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => {
	const { bean, ...stand } = beanCatalog.cardSnapshot(Number(params.id));
	if (!bean) error(404);
	return { bean, ...stand, rebuyRows: kaufzeilenVon(bean.id) };
};
