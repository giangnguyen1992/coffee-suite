import { fail, redirect } from '@sveltejs/kit';
import { freischalten, passwortPruefen, zielLesen } from '#lib/server/zugang/index.ts';
import type { Actions, PageServerLoad } from './$types';

const STATUS = { falsch: 400, gesperrt: 429 };

export const load: PageServerLoad = ({ setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store' });
};

export const actions = {
	default: async ({ request, cookies, url }) => {
		const formular = await request.formData().catch(() => null);
		if (!formular) return fail(400, { urteil: 'unlesbar' } as const);

		const eingabe = formular.get('passwort');
		const ergebnis = passwortPruefen(typeof eingabe === 'string' ? eingabe : '', Date.now());
		if (ergebnis.urteil !== 'richtig') return fail(STATUS[ergebnis.urteil], ergebnis);

		freischalten(cookies, Date.now());
		redirect(303, zielLesen(url.searchParams.get('ziel')));
	}
} satisfies Actions;
