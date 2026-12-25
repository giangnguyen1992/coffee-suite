import { page } from '$app/state';
import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
import { notzettel } from '#lib/notzettel.svelte.ts';
import type { Shotende } from '#lib/server/theke/index.ts';
import { shotFertig } from '#lib/theke.remote.ts';
import { bliebOhneAntwort, inFrist, verbindung } from '#lib/verbindung.svelte.ts';
import { warum } from './nichtgrund.ts';
import { wartende, type WartenderShot } from './wartende.svelte.ts';
import { SCHON_EINGETRAGEN, wertetext } from './wertetext.ts';

type Nachgereichter = { shot: WartenderShot; ende: Shotende };

const ANTWORT_MS = 10_000;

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
		if (!wartende.neuLesen().some(({ shotId }) => shotId === shot.shotId)) return;
		wartende.vergessen(shot.shotId);
		notzettel.bestellungErledigt(shot.bestellungId);
		nachgereichte = [...nachgereichte, { shot, ende }];
		standwechsel++;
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
	const { tropfenUm, kuerzel: _, getraenk: __, ...werte } = shot;
	const tropfenVor = Math.max(0, Date.now() - tropfenUm);
	const antwort = shotFertig({ ...werte, tropfenVor }).then(angekommen);
	await inFrist(verbindung.beobachten(antwort), ANTWORT_MS);
}

async function nacheinander(): Promise<boolean> {
	const versuchte: string[] = [];
	for (;;) {
		const naechster = wartende
			.neuLesen()
			.find(({ shotId }) => shotId !== shotAnDerTafel && !versuchte.includes(shotId));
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
		await neuLadenWennGesperrt(fehler);
		return !bliebOhneAntwort(fehler);
	}
}

function meldungZu(alle: readonly Nachgereichter[]): string | undefined {
	const laute = alle.filter(({ ende }) => ende.ergebnis !== 'verworfen');
	for (const { shot, ende } of laute) {
		if (ende.ergebnis === 'fremd') return warum(ende, shot);
	}
	const [erster] = laute;
	if (!erster) return;
	if (laute.length > 1) return `${laute.length} Shots nachgereicht`;
	if (erster.ende.ergebnis === 'schon-da') return SCHON_EINGETRAGEN;
	return `Shot nachgereicht: ${wertetext(erster.shot)}`;
}
