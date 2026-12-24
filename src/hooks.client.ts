import type { HandleClientError } from '@sveltejs/kit/hooks';
import { browserfehlerSchicken } from '#lib/browserfehler.ts';

export const handleError: HandleClientError = ({ kind, error }) => {
	if (kind !== 'unknown') return;
	console.error(error);
	browserfehlerSchicken(error);
};
