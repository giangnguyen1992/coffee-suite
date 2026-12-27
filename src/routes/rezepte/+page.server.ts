import { redirect } from '@sveltejs/kit';
import { getraenkAus } from '#lib/getraenke.ts';
import { rezeptseite } from '#lib/server/rezeptstand.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url: { searchParams } }) => {
	const kuerzel = searchParams.get('person') ?? '';
	const getraenk = getraenkAus(searchParams.get('getraenk'));
	const bohneId = searchParams.has('bohne') ? Number(searchParams.get('bohne')) : undefined;
	const seite = rezeptseite({ kuerzel, getraenk, bohneId }, new Date());
	return { seite: seite ?? redirect(307, '/') };
};
