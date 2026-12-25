import { error } from '@sveltejs/kit';
import { shotdetails } from '#lib/server/verlaufsstand.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => ({
	details: shotdetails(params.shotId, new Date()) ?? error(404)
});
