import { goto } from '$app/navigation';
import { page } from '$app/state';
import type { FrischerStand } from './frischerStand.svelte.ts';
import { neuLadenWennGesperrt } from './gesperrt.ts';
import { notzettel } from './notzettel.svelte.ts';
import type { Getraenk } from './server/rezeptbuch/index.ts';
import type { Dran, Tippergebnis } from './server/theke/index.ts';
import { nachreichen } from './shot/nachreichen.svelte.ts';
import { antippen } from './theke.remote.ts';
import { bliebOhneAntwort } from './verbindung.svelte.ts';

export type Thekenstand = FrischerStand<
	Awaited<ReturnType<typeof import('./theke.remote.ts').stand>>
>;

type Tipp = {
	kuerzel: string;
	getraenk: Getraenk;
	bohneId: number;
	rezeptversionId?: number;
	uebernehmen?: number;
};
type Antwort = Awaited<ReturnType<typeof antippen>> | { ergebnis: 'keine-antwort' };
type Besetzt = Extract<Tippergebnis, { ergebnis: 'besetzt' }>;
type Stand =
	| { status: 'ruht'; meldung?: string; nurBeimShot?: true }
	| { status: 'laeuft'; tipp: Tipp; naechster?: Tipp }
	| { status: 'fragt'; tipp: Tipp; bestellung: Besetzt['bestellung'] };

export const KEINE_ANTWORT = 'Keine Antwort. Versuch es noch einmal.';
export const UEBERHOLT = 'Das hat sich gerade geändert. Schau noch mal.';

export const MELDUNGEN: Record<
	Exclude<
		Antwort['ergebnis'],
		| 'besetzt'
		| 'aktiv'
		| 'nachfrage'
		| 'abgeloest'
		| 'shot-laeuft'
		| 'nicht-erreichbar'
		| 'login-ungueltig'
	>,
	string
> = {
	'keine-fellow': 'Die App spricht mit keiner Fellow.',
	'ausserhalb-der-grenzen': 'Die Maschine nimmt dieses Rezept nicht an.',
	'keine-offene-packung': 'Diese Packung ist nicht mehr offen.',
	'keine-antwort': KEINE_ANTWORT
};

let stand = $state.raw<Stand>({ status: 'ruht' });

export const getraenkweg = {
	get stand() {
		return stand;
	},
	tippen(tipp: Tipp, theke: Thekenstand): void {
		if (stand.status !== 'laeuft') return void senden(tipp, theke);
		const { tipp: laufender } = stand;
		const naechster = istDerselbe(tipp, laufender) ? undefined : tipp;
		stand = { status: 'laeuft', tipp: laufender, naechster };
	},
	verlassen(): void {
		if (stand.status !== 'laeuft') stand = { status: 'ruht' };
	}
};

async function senden(tipp: Tipp, theke: Thekenstand): Promise<void> {
	stand = { status: 'laeuft', tipp };
	const antwort = await abschicken(tipp, theke);
	const hatEigenenBildschirm = ['aktiv', 'nicht-erreichbar', 'login-ungueltig'].includes(
		antwort.ergebnis
	);
	if (hatEigenenBildschirm && !gemerkter() && istBeiGetraenkenVon(tipp)) {
		const adresse = rezeptadresse(tipp);
		await goto(adresse, { replace: adresse === page.url.pathname + page.url.search });
	}
	if (antwort.ergebnis === 'nachfrage' && !gemerkter() && istBeiGetraenkenVon(tipp)) {
		await goto(kaffeefrageadresse(tipp, antwort.shotId), { replace: true });
	}
	const naechster = gemerkter();
	if (naechster) return senden(naechster, theke);
	stand = istBeiGetraenkenVon(tipp) ? ausgang(antwort, tipp, theke.stand.dran) : { status: 'ruht' };
}

async function abschicken(tipp: Tipp, theke: Thekenstand): Promise<Antwort> {
	if (!(await nachreichen.alle())) return { ergebnis: 'keine-antwort' };
	try {
		return await notzettel.schicken(theke, () => antippen(tipp), { art: 'tipp', ...tipp });
	} catch (fehler) {
		if (bliebOhneAntwort(fehler)) stand = { status: 'laeuft', tipp };
		await neuLadenWennGesperrt(fehler);
		return { ergebnis: 'keine-antwort' };
	}
}

function gemerkter(): Tipp | undefined {
	return stand.status === 'laeuft' ? stand.naechster : undefined;
}

function ausgang(antwort: Antwort, tipp: Tipp, dran: Dran | null): Stand {
	switch (antwort.ergebnis) {
		case 'besetzt':
			return { status: 'fragt', tipp, bestellung: antwort.bestellung };
		case 'aktiv':
		case 'nachfrage':
		case 'nicht-erreichbar':
		case 'login-ungueltig':
			return { status: 'ruht' };
		case 'abgeloest': {
			const andere = dran && dran.kuerzel !== tipp.kuerzel;
			return { status: 'ruht', meldung: andere ? `${dran.name} hat übernommen.` : undefined };
		}
		case 'shot-laeuft':
			return { status: 'ruht', meldung: 'Shot läuft, danach bist du dran.', nurBeimShot: true };
		default:
			return { status: 'ruht', meldung: MELDUNGEN[antwort.ergebnis] };
	}
}

function istDerselbe(einer: Tipp, anderer: Tipp): boolean {
	return (
		einer.kuerzel === anderer.kuerzel &&
		einer.getraenk === anderer.getraenk &&
		einer.bohneId === anderer.bohneId &&
		(einer.rezeptversionId ?? anderer.rezeptversionId) === anderer.rezeptversionId
	);
}

function istBeiGetraenkenVon({ kuerzel }: Tipp): boolean {
	const { searchParams } = page.url;
	return (
		page.route.id === '/' && searchParams.get('person') === kuerzel && !searchParams.has('shot')
	);
}

export async function zumStart(): Promise<void> {
	if (page.route.id === '/' && page.url.search) await goto('/');
}

export async function zumHinweis({
	kuerzel,
	shotId
}: {
	kuerzel: string;
	shotId: string;
}): Promise<void> {
	await goto(nachfrageadresse(kuerzel, shotId));
}

export function personenadresse(kuerzel: string, bohneId?: number): string {
	const adresse = `/?person=${kuerzel}`;
	return bohneId === undefined ? adresse : `${adresse}&bohne=${bohneId}`;
}

export function nachfrageadresse(kuerzel: string, shotId: string): string {
	return `${personenadresse(kuerzel)}&shot=${shotId}`;
}

export function kaffeefrageadresse(
	wahl: Pick<Tipp, 'kuerzel' | 'getraenk'>,
	shotId: string
): string {
	return `${rezeptadresse(wahl)}&shot=${shotId}`;
}

export function rezeptadresse({ kuerzel, getraenk }: Pick<Tipp, 'kuerzel' | 'getraenk'>): string {
	return `${personenadresse(kuerzel)}&getraenk=${getraenk}`;
}
