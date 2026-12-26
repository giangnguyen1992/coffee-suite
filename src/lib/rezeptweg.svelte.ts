import { createContext } from 'svelte';
import type { FrischerStand } from './frischerStand.svelte.ts';
import { neuLadenWennGesperrt } from './gesperrt.ts';
import type { Thekenstand } from './getraenkweg.svelte.ts';
import { notzettel } from './notzettel.svelte.ts';
import type { Getraenk } from './server/rezeptbuch/index.ts';
import { nachreichen } from './shot/nachreichen.svelte.ts';

export const [rezepttheke, rezeptthekeSetzen] = createContext<{ readonly theke: Thekenstand }>();

export function rezepteadresse({
	kuerzel,
	getraenk,
	bohneId
}: {
	kuerzel: string;
	getraenk?: Getraenk;
	bohneId?: number;
}): string {
	const suche = new URLSearchParams({ person: kuerzel });
	if (getraenk) suche.set('getraenk', getraenk);
	if (bohneId !== undefined) suche.set('bohne', String(bohneId));
	return `/rezepte?${suche}`;
}

export async function rezeptaenderungSchicken<Antwort>(
	aufrufen: () => Promise<Antwort>,
	{
		theke,
		frisch,
		aenderung
	}: {
		theke: Thekenstand;
		frisch: Pick<FrischerStand, 'mitFrischemStand'>;
		aenderung: Parameters<typeof notzettel.schicken>[2];
	}
): Promise<Antwort | undefined> {
	if (!(await nachreichen.alle())) return undefined;
	try {
		return await notzettel.schicken(theke, () => frisch.mitFrischemStand(aufrufen), aenderung);
	} catch (fehler) {
		await neuLadenWennGesperrt(fehler);
		return undefined;
	}
}
