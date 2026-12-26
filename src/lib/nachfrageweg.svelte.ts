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
	reglerSetzen,
	tippAblehnen,
	tippAnnehmen,
	urteilen,
	zielUebernehmen
} from './nachfrage.remote.ts';
import type { Regler } from './server/nachfrage.ts';

export type Duellurteil = Parameters<typeof urteilen>[0]['urteil'];
type Nachfragestand = FrischerStand<
	Awaited<ReturnType<typeof import('./nachfrage.remote.ts').nachfrage>>
>;
export type Antwortweg = ReturnType<typeof antwortwegErzeugen>;

type Tipp = { urteil: Duellurteil; getipptUm: number };
type Antwort =
	| { status: 'ruht' | 'gescheitert' }
	| ({ status: 'laeuft'; naechster?: Tipp } & Tipp)
	| ({ status: 'gespeichert' } & Tipp);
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
	async ladenGescheitert(kuerzel: string, fehler: unknown): Promise<void> {
		await neuLadenWennGesperrt(fehler);
		await goto(personenadresse(kuerzel), { replace: true });
		meldung = KEINE_ANTWORT;
	}
};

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

	const offene = $derived(frisch.stand.offene);
	const ansicht = $derived.by(() => {
		if (offene?.art !== 'duell') return offene?.art ?? 'geschlossen';
		const { urteil } = offene.duell;
		const istOffen = urteil === null || urteil === 'weiss-nicht-mehr';
		return istOffen || wirdGeaendert || antwort.status !== 'ruht' ? 'duell' : 'ergebnis';
	});
	const gewaehlt = $derived.by((): Duellurteil | null => {
		if (antwort.status === 'laeuft') return (antwort.naechster ?? antwort).urteil;
		if (antwort.status === 'gespeichert') return antwort.urteil;
		return offene?.art === 'duell' ? offene.duell.urteil : null;
	});

	$effect(ergebnisAbwarten);
	$effect(geschlosseneVerlassen);

	function ergebnisAbwarten() {
		if (antwort.status !== 'gespeichert') return;
		const wecker = setTimeout(
			() => bildschirmWechseln(ergebnisZeigen),
			antwort.getipptUm + dauerVon(antwort.urteil) - performance.now()
		);
		return () => clearTimeout(wecker);
	}

	function dauerVon(urteil: Duellurteil): number {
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

	async function antworten(tipp: Tipp): Promise<void> {
		antwort = { status: 'laeuft', ...tipp };
		const ergebnis = await schicken(() => urteilen({ ...wahl, urteil: tipp.urteil }));
		if (antwort.naechster) return antworten(antwort.naechster);
		if (!frisch.istDa) return;
		if (ergebnis === undefined) antwort = { status: 'gescheitert' };
		else if (ergebnis === 'geschlossen') antwort = { status: 'ruht' };
		else if (tipp.urteil !== 'weiss-nicht-mehr') antwort = { ...antwort, status: 'gespeichert' };
		else if (istBeimKaffee) await zumKaffee();
		else await verlassen('Macht nichts, der Neue kommt nochmal dran');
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

	async function verlassen(danach?: string, adresse = '/'): Promise<void> {
		await goto(adresse, { replace: true });
		meldung = danach;
	}

	return {
		istBeimKaffee,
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
			const { staerke = null, geschmack = null } = offene?.regler ?? {};
			return {
				staerke: offeneRegler.staerke ?? staerke,
				geschmack: offeneRegler.geschmack ?? geschmack
			};
		},
		get zielfrage() {
			const zielfrage = offene?.art === 'duell' ? offene.duell.zielfrage : null;
			return zielfrage?.menge === abgelehnteMenge ? null : zielfrage;
		},
		waehlen(urteil: Duellurteil): void {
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
		async soLassen(kennung: string): Promise<void> {
			const ergebnis = await schrittTun(() => tippAblehnen({ ...wahl, kennung }));
			if (ergebnis === 'ueberholt') schritt = { status: 'ruht', meldung: UEBERHOLT };
			if (ergebnis !== 'abgelehnt' || !offene) return;
			await (istBeimKaffee ? zumKaffee(offene.beste.rezeptversionId) : verlassen());
		},
		async fertig(): Promise<void> {
			await (istBeimKaffee ? zumKaffee() : verlassen());
		},
		verlassen: () => verlassen()
	};
}
