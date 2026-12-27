import { untrack } from 'svelte';
import { prefersReducedMotion } from 'svelte/motion';
import { goto } from '$app/navigation';
import type { FrischerStand } from './frischerStand.svelte.ts';
import { neuLadenWennGesperrt } from './gesperrt.ts';
import { GETRAENKE } from './getraenke.ts';
import {
	getraenkweg,
	KEINE_ANTWORT,
	personenadresse,
	UEBERHOLT,
	type Thekenstand
} from './getraenkweg.svelte.ts';
import {
	nochmalAnnehmen,
	reglerSetzen,
	tippAblehnen,
	tippAnnehmen,
	urteilen,
	verungluecktSetzen,
	zaehlenLassen,
	zielUebernehmen
} from './nachfrage.remote.ts';
import type { Nachfrage, Regler } from './server/nachfrage.ts';
import type { Tipp } from './server/rezeptbuch/index.ts';
import { mitFolgensatz } from './shotaenderung.ts';

export type Duellurteil = Parameters<typeof urteilen>[0]['urteil'];
export type Duellantwort = Duellurteil | 'verunglueckt';
type Nachfragestand = FrischerStand<
	Awaited<ReturnType<typeof import('./nachfrage.remote.ts').nachfrage>>
>;
export type Antwortweg = ReturnType<typeof antwortwegErzeugen>;

type Getippter = { urteil: Duellantwort; getipptUm: number };
type Antwort =
	| { status: 'ruht' | 'gescheitert' }
	| ({ status: 'laeuft'; naechster?: Getippter } & Getippter)
	| ({ status: 'gespeichert' } & Getippter);
type Schritt = { status: 'laeuft' } | { status: 'ruht'; meldung?: string };

const REGLER = ['staerke', 'geschmack'] as const;
const MIT_KRONENFLUG_MS = 1450;
const OHNE_KRONENFLUG_MS = 900;

const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

let meldung = $state<string>();

export const nachfrageweg = {
	get meldung() {
		return meldung;
	},
	meldungGesehen(): void {
		meldung = undefined;
	},
	verlassen,
	async ladenGescheitert(kuerzel: string, fehler: unknown): Promise<void> {
		await neuLadenWennGesperrt(fehler);
		await verlassen(KEINE_ANTWORT, personenadresse(kuerzel));
	}
};

async function verlassen(danach?: string, adresse = '/'): Promise<void> {
	await goto(adresse, { replace: true });
	meldung = danach;
}

export function antwortwegErzeugen({
	kuerzel,
	shotId,
	istBeimKaffee,
	frisch,
	theke,
	bildschirmWechseln
}: {
	kuerzel: string;
	shotId: string;
	istBeimKaffee: boolean;
	frisch: Nachfragestand;
	theke: Thekenstand;
	bildschirmWechseln: (wechseln: () => void) => void;
}) {
	const wahl = { kuerzel, shotId };
	let antwort = $state.raw<Antwort>({ status: 'ruht' });
	let wirdGeaendert = $state(false);
	let schritt = $state.raw<Schritt>({ status: 'ruht' });
	let offeneRegler = $state.raw<Partial<Record<Regler, number>>>({});
	let reglerUnterwegs = false;
	let abgelehnteMenge = $state<number>();

	let festgehaltene = $state.raw<Nachfrage | null>(null);

	const offene = $derived(festgehaltene ?? frisch.stand.offene);
	const reglernachfrage = $derived(offene?.art === 'hinweis' ? null : offene);
	const ansicht = $derived.by(() => {
		if (offene?.art !== 'duell') return offene?.art ?? 'geschlossen';
		const { urteil } = offene.duell;
		const istOffen = urteil === null || urteil === 'weiss-nicht-mehr';
		return istOffen || wirdGeaendert || antwort.status !== 'ruht' ? 'duell' : 'ergebnis';
	});
	const gewaehlt = $derived.by((): Duellurteil | null => {
		const { urteil } = getippter() ?? {};
		if (urteil) return urteil === 'verunglueckt' ? 'weiss-nicht-mehr' : urteil;
		return offene?.art === 'duell' ? offene.duell.urteil : null;
	});

	$effect(ergebnisAbwarten);
	$effect(geschlosseneVerlassen);

	function getippter(): Getippter | undefined {
		if (antwort.status === 'laeuft') return antwort.naechster ?? antwort;
		return antwort.status === 'gespeichert' ? antwort : undefined;
	}

	function ergebnisAbwarten() {
		if (antwort.status !== 'gespeichert') return;
		const wecker = setTimeout(
			() => bildschirmWechseln(ergebnisZeigen),
			antwort.getipptUm + dauerVon(antwort.urteil) - performance.now()
		);
		return () => clearTimeout(wecker);
	}

	function dauerVon(urteil: Duellantwort): number {
		const fliegt = urteil === 'besser' && offene?.art === 'duell' && offene.duell.zaehlt;
		return fliegt && !prefersReducedMotion.current ? MIT_KRONENFLUG_MS : OHNE_KRONENFLUG_MS;
	}

	function ergebnisZeigen() {
		antwort = { status: 'ruht' };
		schritt = { status: 'ruht' };
		wirdGeaendert = false;
		abgelehnteMenge = undefined;
	}

	function geschlosseneVerlassen() {
		if (offene === null) untrack(() => void verlassen(UEBERHOLT, personenadresse(kuerzel)));
	}

	async function schicken<Ergebnis>(
		aufrufen: () => Promise<Ergebnis>
	): Promise<Ergebnis | undefined> {
		try {
			return await theke.mitFrischemStand(() => frisch.mitFrischemStand(aufrufen));
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
			return undefined;
		}
	}

	async function antworten(tipp: Getippter): Promise<void> {
		const { urteil } = tipp;
		antwort = { status: 'laeuft', ...tipp };
		if (urteil === 'verunglueckt') return verunglueckt();
		const ergebnis = await schicken(() => urteilen({ ...wahl, urteil }));
		if (antwort.naechster) return antworten(antwort.naechster);
		if (!frisch.istDa) return;
		if (ergebnis === undefined) antwort = { status: 'gescheitert' };
		else if (ergebnis === 'geschlossen') antwort = { status: 'ruht' };
		else if (urteil !== 'weiss-nicht-mehr') antwort = { ...antwort, status: 'gespeichert' };
		else if (istBeimKaffee) await zumKaffee();
		else {
			const { kommtNochmal } = frisch.stand.offene ?? {};
			await verlassen(kommtNochmal ? 'Macht nichts, der Neue kommt nochmal dran' : 'Macht nichts');
		}
	}

	async function verunglueckt(): Promise<void> {
		festgehaltene = offene;
		const antwortet = await schicken(() => verungluecktSetzen({ ...wahl, verunglueckt: true }));
		if (!frisch.istDa) return;
		if (antwortet?.ergebnis === 'gespeichert') {
			const danach = frisch.stand.offene ?? offene;
			if (istBeimKaffee && danach?.istVersuch) return zumKaffee();
			if (istBeimKaffee) return zumWartendenKaffee(offene?.rezeptversionId);
			return verlassen(mitFolgensatz('Verunglückt, zählt nicht.', antwortet.aenderung));
		}
		antwort = { status: antwortet ? 'ruht' : 'gescheitert' };
		festgehaltene = null;
	}

	async function reglerSchicken(): Promise<void> {
		const regler = REGLER.find((einer) => offeneRegler[einer] !== undefined);
		const stufe = regler && offeneRegler[regler];
		if (!regler || stufe === undefined) return;
		const ergebnis = await schicken(() => reglerSetzen({ ...wahl, regler, stufe }));
		if (offeneRegler[regler] === stufe) {
			offeneRegler = { ...offeneRegler, [regler]: undefined };
			if (ergebnis !== 'gespeichert' && schritt.status === 'ruht') {
				const warum = ergebnis === undefined ? KEINE_ANTWORT : UEBERHOLT;
				schritt = { status: 'ruht', meldung: warum };
			}
		}
		return reglerSchicken();
	}

	async function schrittTun<Ergebnis>(
		aufrufen: () => Promise<Ergebnis>
	): Promise<Ergebnis | undefined> {
		if (schritt.status === 'laeuft') return;
		schritt = { status: 'laeuft' };
		const ergebnis = await schicken(aufrufen);
		if (!frisch.istDa) return;
		schritt = { status: 'ruht', meldung: ergebnis === undefined ? KEINE_ANTWORT : undefined };
		return ergebnis;
	}

	async function festhalten<Ergebnis>(
		aufrufen: () => Promise<Ergebnis>
	): Promise<Ergebnis | undefined> {
		festgehaltene = offene;
		return schrittTun(aufrufen);
	}

	function loslassen(ergebnis: string | undefined): void {
		if (!frisch.istDa) return;
		bildschirmWechseln(() => {
			festgehaltene = null;
			if (ergebnis === 'geschlossen') schritt = { status: 'ruht', meldung: UEBERHOLT };
		});
	}

	function mengeAblehnen(menge: number) {
		bildschirmWechseln(() => {
			abgelehnteMenge = menge;
		});
	}

	async function zumKaffee(rezeptversionId?: number): Promise<void> {
		if (!offene) return;
		const { getraenk, bohneId } = offene;
		await goto(personenadresse(kuerzel), { replace: true });
		getraenkweg.tippen({ kuerzel, getraenk, bohneId, rezeptversionId }, theke);
	}

	async function zumWartendenKaffee(sonst?: number): Promise<void> {
		await zumKaffee((frisch.stand.offene ?? offene)?.wartendeId ?? sonst);
	}

	return {
		istBeimKaffee,
		get offene() {
			return offene;
		},
		get ansicht() {
			return ansicht;
		},
		get gewaehlt() {
			return gewaehlt;
		},
		get istGescheitert() {
			return antwort.status === 'gescheitert';
		},
		get schritt() {
			return schritt;
		},
		get regler(): Record<Regler, number | null> {
			const { staerke = null, geschmack = null } = reglernachfrage?.regler ?? {};
			return {
				staerke: offeneRegler.staerke ?? staerke,
				geschmack: offeneRegler.geschmack ?? geschmack
			};
		},
		get zielfrage() {
			const zielfrage = offene?.art === 'duell' ? offene.duell.zielfrage : null;
			return zielfrage?.menge === abgelehnteMenge ? null : zielfrage;
		},
		waehlen(urteil: Duellantwort): void {
			if (antwort.status === 'laeuft' && getippter()?.urteil === 'verunglueckt') return;
			const tipp = { urteil, getipptUm: performance.now() };
			if (antwort.status === 'laeuft') {
				antwort =
					antwort.urteil === urteil
						? { status: 'laeuft', ...tipp }
						: { ...antwort, naechster: tipp };
			} else if (antwort.status !== 'gespeichert' || antwort.urteil !== urteil) {
				void antworten(tipp);
			}
		},
		aendern(): void {
			bildschirmWechseln(() => {
				wirdGeaendert = true;
			});
		},
		async reglerTippen(regler: Regler, stufe: number): Promise<void> {
			offeneRegler = { ...offeneRegler, [regler]: stufe };
			if (schritt.status === 'ruht') schritt = { status: 'ruht' };
			if (reglerUnterwegs) return;
			reglerUnterwegs = true;
			await reglerSchicken();
			reglerUnterwegs = false;
		},
		async zielUebernehmen(menge: number): Promise<void> {
			const ergebnis = await schrittTun(() => zielUebernehmen({ ...wahl, menge }));
			if (ergebnis === 'ueberholt') schritt = { status: 'ruht', meldung: UEBERHOLT };
			if (ergebnis !== 'ausserhalb-der-grenzen') return;
			mengeAblehnen(menge);
			const nichtMoeglich = `${zahlen.format(menge)} g kann die Maschine nicht. Dein Ziel bleibt.`;
			schritt = { status: 'ruht', meldung: nichtMoeglich };
		},
		zielAblehnen: mengeAblehnen,
		async probieren(kennung: string): Promise<void> {
			const antwort = await schrittTun(() => tippAnnehmen({ ...wahl, kennung }));
			if (antwort?.ergebnis === 'ueberholt') schritt = { status: 'ruht', meldung: UEBERHOLT };
			if (antwort?.ergebnis !== 'angenommen' || !offene) return;
			if (istBeimKaffee) return zumKaffee(antwort.rezeptversionId);
			await verlassen(`Liegt beim nächsten ${GETRAENKE[offene.getraenk]} bereit`);
		},
		async versuchWiederholen(kennung: string): Promise<void> {
			const antwort = await schrittTun(() => nochmalAnnehmen({ ...wahl, kennung }));
			if (antwort?.ergebnis === 'ueberholt') schritt = { status: 'ruht', meldung: UEBERHOLT };
			if (antwort?.ergebnis !== 'angenommen') return;
			const { istProbierbar, rezeptversionId } = antwort;
			if (istBeimKaffee) return zumKaffee(istProbierbar ? rezeptversionId : undefined);
			await verlassen('Liegt als „Mutig heute?“ bereit');
		},
		async soLassen({ kennung, von }: Extract<Tipp, { art: 'tipp' }>): Promise<void> {
			const ergebnis = await schrittTun(() => tippAblehnen({ ...wahl, kennung }));
			if (ergebnis === 'ueberholt') schritt = { status: 'ruht', meldung: UEBERHOLT };
			if (ergebnis !== 'abgelehnt' || !reglernachfrage) return;
			if (!istBeimKaffee) await verlassen();
			else if (von === 'claude') await zumKaffee();
			else await zumWartendenKaffee(reglernachfrage.beste.rezeptversionId);
		},
		async nochmal(): Promise<void> {
			await zumKaffee(offene?.rezeptversionId);
		},
		async zaehltDoch(): Promise<void> {
			if (schritt.status === 'laeuft') return;
			loslassen(await festhalten(() => zaehlenLassen(wahl)));
		},
		async dochNichtVerunglueckt(): Promise<void> {
			if (schritt.status === 'laeuft') return;
			const antwortet = await festhalten(() =>
				verungluecktSetzen({ ...wahl, verunglueckt: false })
			);
			if (antwortet?.ergebnis === 'gespeichert' && !frisch.stand.offene) {
				return verlassen(mitFolgensatz('Nicht mehr verunglückt.', antwortet.aenderung));
			}
			loslassen(antwortet?.ergebnis);
		},
		async fertig(): Promise<void> {
			await (istBeimKaffee ? zumKaffee() : verlassen());
		},
		verlassen: () => verlassen()
	};
}
