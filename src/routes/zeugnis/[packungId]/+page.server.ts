import { error } from '@sveltejs/kit';
import { zeugnisseite } from '#lib/server/zeugnisstand.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, url }) => {
	const kuerzel = url.searchParams.get('person');
	const gesucht = { packungId: Number(params.packungId), kuerzel };
	return { seite: zeugnisseite(gesucht, new Date()) ?? error(404) };
};
