import { redirect } from '@sveltejs/kit';
import { geschmacksstand } from '#lib/server/geschmacksstand.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({
	seite: geschmacksstand(url.searchParams.get('person') ?? '') ?? redirect(307, '/')
});
