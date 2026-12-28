import { isHttpError } from '@sveltejs/kit';
import { page } from '$app/state';
import { browserfehlerSchicken } from '#lib/browserfehler.ts';
import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
import { notzettel } from '#lib/notzettel.svelte.ts';
import type { Shotende } from '#lib/server/theke/index.ts';
import { shotAbbrechen, shotFertig } from '#lib/theke.remote.ts';
import { bliebOhneAntwort, inFrist, verbindung } from '#lib/verbindung.svelte.ts';
import {
	wartende,
	type AbgelehnterShot,
	type Ablehnungsgrund,
	type WartenderShot
} from './wartende.svelte.ts';
import { SCHON_EINGETRAGEN, wertetext } from './wertetext.ts';

type Nachgereichter = { shot: WartenderShot; ende: Shotende };

const ANTWORT_MS = 10_000;

let beantworteteSeitLaden: readonly string[] = [];
let shotAnDerTafel: string | undefined;
let durchgang: Promise<boolean> | undefined;
let nachgereichte = $state.raw<readonly Nachgereichter[]>([]);
let standwechsel = $state(0);

export const nachreichen = {
	get meldung() {
		return meldungZu(nachgereichte);
	},
	get standwechsel() {
		return standwechsel;
	},
	alle(): Promise<boolean> {
		durchgang ??= nacheinander().finally(() => {
			durchgang = undefined;
		});
		return durchgang;
	},
	beantwortet(shot: WartenderShot, ende: Shotende): void {
		if (!wartende.liegtNochDa(shot.shotId)) return;
		standwechsel++;
		const grund = ablehnungsgrundAus(ende);
		if (grund) return ablehnen(shot.shotId, grund);
		wartende.vergessen(shot.shotId);
		notzettel.bestellungErledigt(shot.bestellungId);
		if (ende.ergebnis !== 'verworfen') nachgereichte = [...nachgereichte, { shot, ende }];
	},
	auslassen(shotId: string | undefined): void {
		shotAnDerTafel = shotId;
	},
	meldungGesehen(): void {
		nachgereichte = [];
	}
};

export async function shotSchicken(
	shot: WartenderShot,
	angekommen: (ende: Shotende) => void | Promise<void>
): Promise<void> {
	const { tropfenUm, kuerzel: _, getraenk: __, abgelehnt: ___, ...werte } = shot;
	const tropfenVor = Math.max(0, Date.now() - tropfenUm);
	const antwort = shotFertig({ ...werte, tropfenVor }).then(angekommen);
	try {
		await inFrist(verbindung.beobachten(antwort), ANTWORT_MS);
	} catch (fehler) {
		if (istUngueltig(fehler)) await shotBeenden(shot.shotId);
		throw fehler;
	}
}

export async function shotBeenden(shotId: string): Promise<void> {
	await inFrist(shotAbbrechen({ shotId }), ANTWORT_MS).catch(() => undefined);
	standwechsel++;
}

async function nacheinander(): Promise<boolean> {
	const versuchte: string[] = [];
	for (;;) {
		const naechster = [...wartende.neuLesen(), ...wartende.abgelehnte.filter(darfNochmal)].find(
			({ shotId }) => shotId !== shotAnDerTafel && !versuchte.includes(shotId)
		);
		if (!naechster) return true;
		if (verbindung.istWeg || page.status >= 500) return false;
		versuchte.push(naechster.shotId);
		if (!(await wirdBeantwortet(naechster))) return false;
	}
}

async function wirdBeantwortet(shot: WartenderShot): Promise<boolean> {
	try {
		await shotSchicken(shot, (ende) => nachreichen.beantwortet(shot, ende));
		return true;
	} catch (fehler) {
		if (istUngueltig(fehler)) {
			ablehnen(shot.shotId, 'ungueltig');
			return true;
		}
		await neuLadenWennGesperrt(fehler);
		return !bliebOhneAntwort(fehler);
	}
}

function istUngueltig(fehler: unknown): boolean {
	return isHttpError(fehler, 400) || isHttpError(fehler, 413);
}

function darfNochmal({ shotId, abgelehnt }: AbgelehnterShot): boolean {
	return abgelehnt === 'ungueltig' && !beantworteteSeitLaden.includes(shotId);
}

function ablehnungsgrundAus(ende: Shotende): Ablehnungsgrund | undefined {
	switch (ende.ergebnis) {
		case 'fremd':
			return 'fremd';
		case 'verworfen':
			return ende.grund === 'gab-keinen' ? undefined : ende.grund;
		case 'gespeichert':
		case 'schon-da':
			return undefined;
		default:
			return ende satisfies never;
	}
}

function ablehnen(shotId: string, grund: Ablehnungsgrund): void {
	beantworteteSeitLaden = [...beantworteteSeitLaden, shotId];
	const istNeu = wartende.ablehnen(shotId, grund);
	if (!istNeu) return;
	browserfehlerSchicken(new Error(`Der Server lehnt den Shot ${shotId} ab: ${grund}`));
}

function meldungZu(alle: readonly Nachgereichter[]): string | undefined {
	const [erster] = alle;
	if (!erster) return;
	if (alle.length > 1) return `${alle.length} Shots nachgereicht`;
	if (erster.ende.ergebnis === 'schon-da') return SCHON_EINGETRAGEN;
	return `Shot nachgereicht: ${wertetext(erster.shot)}`;
}
