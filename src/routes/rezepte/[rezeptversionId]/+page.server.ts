import { error } from '@sveltejs/kit';
import { versionsseite } from '#lib/server/rezeptstand.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params }) => ({
	seite: versionsseite(Number(params.rezeptversionId), new Date()) ?? error(404)
});
