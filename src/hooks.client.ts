import type { HandleClientError } from '@sveltejs/kit/hooks';
import { browserfehlerSchicken } from '#lib/browserfehler.ts';
import { bliebOhneAntwort, istNetzfehler } from '#lib/verbindung.svelte.ts';

export const handleError: HandleClientError = ({ kind, error, event }) => {
	if (kind !== 'unknown') return;
	const istAbfrage = event.route.id === null;
	if (istNetzfehler(error) || (istAbfrage && bliebOhneAntwort(error))) return { status: 503 };
	console.error(error);
	browserfehlerSchicken(error);
};
