import { tick } from 'svelte';
import { page } from '$app/state';
import { neuLadenWennGesperrt } from './gesperrt.ts';
import { KEINE_ANTWORT, zumStart } from './getraenkweg.svelte.ts';
import type { Handwerte } from './handwerte.ts';
import { gabKeinen, nachtragen, verlorenenShotAbbrechen } from './nachtragen.remote.ts';
import type { Person } from './server/rezeptbuch/index.ts';
import type { Absage, Dran, Nachtragsergebnis, Nachzutragende } from './server/theke/index.ts';
import { gemerktenShotLesen, shotVergessen, type GemerkterShot } from './shot/gemerkterShot.ts';
import { wartende } from './shot/wartende.svelte.ts';

export type Eingabe = GemerkterShot &
	(
		| { anlass: 'shot-fertig'; bohne: string }
		| { anlass: 'abbruch' }
		| ({ anlass: 'frage' } & Pick<Nachzutragende, 'bohne' | 'angetipptAm'>)
	);
export type Ablehnung = Exclude<
	Nachtragsergebnis | Absage,
	{ ergebnis: 'gespeichert' | 'gab-keinen' }
>;
type Stand = { status: 'zu' } | OffeneEingabe;
export type OffeneEingabe =
	| { status: 'offen'; eingabe: Eingabe; meldung?: string }
	| { status: 'laeuft' | 'beantwortet'; eingabe: Eingabe }
	| { status: 'unklar'; eingabe: Eingabe; werte: Handwerte }
	| { status: 'abgelehnt'; eingabe: Eingabe; ablehnung: Ablehnung };

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

let stand = $state.raw<Stand>({ status: 'zu' });
let gespeichert = $state<string>();
let standwechsel = $state(0);

export const nachtragsweg = {
	get stand() {
		return stand;
	},
	get gespeichert() {
		return gespeichert;
	},
	get standwechsel() {
		return standwechsel;
	},
	shotFertig({ id: bestellungId, kuerzel, name, getraenk, bohne }: Dran): void {
		const shotId = crypto.randomUUID();
		oeffnen({ anlass: 'shot-fertig', shotId, bestellungId, kuerzel, name, getraenk, bohne });
	},
	fragen({ kuerzel, name }: Pick<Person, 'kuerzel' | 'name'>, gefragte: Nachzutragende): void {
		oeffnen({ anlass: 'frage', shotId: crypto.randomUUID(), kuerzel, name, ...gefragte });
	},
	ohneWaage(aufgegebener: GemerkterShot): void {
		oeffnen({ anlass: 'abbruch', ...aufgegebener });
	},
	async nachNeuladen(): Promise<void> {
		const gemerkter = gemerktenShotLesen();
		if (!gemerkter) return;
		shotVergessen();
		const { shotId, bestellungId } = gemerkter;
		if (wartende.neuLesen().some((wartender) => wartender.shotId === shotId)) return;
		const antwort = await verlorenenShotAbbrechen({ shotId, bestellungId }).catch(() => undefined);
		standwechsel++;
		if (antwort?.istNochOffen === false) return;
		oeffnen({ anlass: 'abbruch', ...gemerkter });
	},
	speichern,
	nochmal(): void {
		if (stand.status === 'unklar') void speichern(stand.werte);
	},
	async absagen(): Promise<void> {
		if (stand.status !== 'offen') return;
		const { eingabe } = stand;
		const antwort = await senden(eingabe, gabKeinen({ bestellungId: eingabe.bestellungId }));
		if (!antwort) return beantworten({ status: 'offen', eingabe, meldung: KEINE_ANTWORT });
		if (antwort.ergebnis === 'gab-keinen') return beantworten({ status: 'beantwortet', eingabe });
		beantworten({ status: 'abgelehnt', eingabe, ablehnung: antwort });
	},
	async schliessen(): Promise<void> {
		const istUngewiss = stand.status === 'unklar' || (stand.status === 'offen' && stand.meldung);
		stand = { status: 'zu' };
		if (istUngewiss) standwechsel++;
		await tick();
		if (document.activeElement !== document.body) return;
		document.querySelector<HTMLElement>('main h1')?.focus();
	},
	meldungGesehen(): void {
		gespeichert = undefined;
	}
};

function oeffnen(eingabe: Eingabe): void {
	stand = { status: 'offen', eingabe };
}

async function speichern(werte: Handwerte): Promise<void> {
	if (stand.status !== 'offen' && stand.status !== 'unklar') return;
	const { eingabe } = stand;
	const { bestellungId, shotId, anlass } = eingabe;
	const adresse = page.url.href;
	const antwort = await senden(eingabe, nachtragen({ bestellungId, shotId, ...werte }));
	if (!antwort) return misserfolgZeigen({ status: 'unklar', eingabe, werte });
	if (antwort.ergebnis !== 'gespeichert') {
		return misserfolgZeigen({ status: 'abgelehnt', eingabe, ablehnung: antwort });
	}
	if (anlass !== 'frage' && page.url.href === adresse) await zumStart();
	gespeichert = meldung(werte);
	beantworten({ status: 'beantwortet', eingabe });
}

async function senden<Antwort>(
	eingabe: Eingabe,
	aufruf: Promise<Antwort>
): Promise<Antwort | undefined> {
	stand = { status: 'laeuft', eingabe };
	try {
		return await aufruf;
	} catch (fehler) {
		await neuLadenWennGesperrt(fehler);
		return undefined;
	}
}

function misserfolgZeigen(misserfolg: OffeneEingabe): void {
	if (stand.status === 'zu') stand = { status: 'laeuft', eingabe: misserfolg.eingabe };
	beantworten(misserfolg);
}

function beantworten(naechster: OffeneEingabe): void {
	const istOffen = stand.status === 'laeuft' && stand.eingabe === naechster.eingabe;
	if (istOffen) stand = naechster;
	const hatAntwort = naechster.status === 'beantwortet' || naechster.status === 'abgelehnt';
	if (hatAntwort || !istOffen) standwechsel++;
}

function meldung({ ertrag, sekundenDisplay }: Handwerte): string {
	const werte = [
		ertrag !== null && `${zahlen.format(ertrag)} g`,
		sekundenDisplay !== null && `${zahlen.format(sekundenDisplay)} s am Display`
	].filter(Boolean);
	return werte.length === 0 ? 'Shot gespeichert' : `Shot gespeichert: ${werte.join(', ')}`;
}
