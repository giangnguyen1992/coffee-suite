import { dev } from '$app/env';
import type { ServerInit } from '@sveltejs/kit/hooks';
import { datenbankStarten } from '#lib/server/datenbank/index.ts';
import { freienPortVerlangen, portLesen } from '#lib/server/umgebung.ts';

export const init: ServerInit = async () => {
	const port = portLesen('PORT', 3000);
	if (!dev) await freienPortVerlangen(port);
	await datenbankStarten();
};
