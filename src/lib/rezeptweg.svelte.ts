import { createContext } from 'svelte';
import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { FrischerStand } from './frischerStand.svelte.ts';
import { neuLadenWennGesperrt } from './gesperrt.ts';
import {
	getraenkweg,
	kaffeefrageadresse,
	KEINE_ANTWORT,
	personenadresse,
	UEBERHOLT,
	type Thekenstand
} from './getraenkweg.svelte.ts';
import { notzettel } from './notzettel.svelte.ts';
import { claudesTippProbieren } from './rezepte.remote.ts';
import type { Rezeptwahl } from './server/rezeptstand.ts';
import { nachreichen } from './shot/nachreichen.svelte.ts';

export const [rezepttheke, rezeptthekeSetzen] = createContext<{ readonly theke: Thekenstand }>();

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

export async function aufDieMaschine(
	tipp: Rezeptwahl & { rezeptversionId: number },
	theke: Thekenstand
): Promise<void> {
	if (page.route.id !== '/') await goto(personenadresse(tipp.kuerzel));
	getraenkweg.tippen(tipp, theke);
}

export async function claudesTippAufDieMaschine(
	{ kennung, ...wahl }: Rezeptwahl & { kennung: string },
	{ theke, frisch }: { theke: Thekenstand; frisch: Pick<FrischerStand, 'mitFrischemStand'> }
): Promise<string | undefined> {
	const { href } = page.url;
	const { kuerzel, getraenk } = wahl;
	const antwort = await rezeptaenderungSchicken(() => claudesTippProbieren({ ...wahl, kennung }), {
		theke,
		frisch,
		aenderung: { art: 'rezept', kuerzel, getraenk }
	});
	if (!antwort) return KEINE_ANTWORT;
	if (page.url.href !== href) return;
	switch (antwort.ergebnis) {
		case 'ueberholt':
			return UEBERHOLT;
		case 'nachfrage':
			await goto(kaffeefrageadresse(wahl, antwort.shotId));
			return;
		case 'angenommen':
			await aufDieMaschine({ ...wahl, rezeptversionId: antwort.rezeptversionId }, theke);
			return;
		default:
			return antwort satisfies never;
	}
}
