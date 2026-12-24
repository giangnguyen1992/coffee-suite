import { fail, redirect } from '@sveltejs/kit';
import { freischalten, passwortPruefen, zielLesen } from '#lib/server/zugang/index.ts';
import type { Actions, PageServerLoad } from './$types';

const STATUS = { falsch: 400, gesperrt: 429 };

export const load: PageServerLoad = ({ setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store' });
};

export const actions = {
	default: async ({ request, cookies, url }) => {
		const eingabe = (await request.formData()).get('passwort');
		const urteil = passwortPruefen(typeof eingabe === 'string' ? eingabe : '', Date.now());
		if (urteil !== 'richtig') return fail(STATUS[urteil], { urteil });

		freischalten(cookies, Date.now());
		redirect(303, zielLesen(url.searchParams.get('ziel')));
	}
} satisfies Actions;
