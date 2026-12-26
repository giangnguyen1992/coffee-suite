import { redirect } from '@sveltejs/kit';
import { getraenkSchema } from '#lib/server/rezeptbuch/index.ts';
import { rezeptseite } from '#lib/server/rezeptstand.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url: { searchParams } }) => {
	const kuerzel = searchParams.get('person') ?? '';
	const getraenk = getraenkSchema.safeParse(searchParams.get('getraenk')).data;
	const bohneId = searchParams.has('bohne') ? Number(searchParams.get('bohne')) : undefined;
	const seite = rezeptseite({ kuerzel, getraenk, bohneId }, new Date());
	return { seite: seite ?? redirect(307, '/') };
};
