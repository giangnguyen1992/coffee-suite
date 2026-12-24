import { z } from 'zod';
import { command, query } from '$app/server';
import { aktivesProfil } from '#lib/server/maschine/index.ts';
import { steuerungsbefehlSchema } from '../simulierte-fellow/steuerung';
import { BEISPIELSTAENDE } from './beispielstaende';
import { fellowstandLesen } from './fellowstand';
import { beispielstandLaden } from './laden';

export const laden = command(z.enum(BEISPIELSTAENDE.map(({ stand }) => stand)), (stand) =>
	beispielstandLaden(stand)
);

export const fellowstand = query(() => fellowstandLesen());

export const fellowSteuern = command(steuerungsbefehlSchema, async (befehl) => {
	fellowstand().set(await fellowstandLesen(befehl));
});

export const appFragen = command(async () => {
	const begonnen = performance.now();
	const profil = await aktivesProfil();
	return { profil, sekunden: (performance.now() - begonnen) / 1000 };
});
