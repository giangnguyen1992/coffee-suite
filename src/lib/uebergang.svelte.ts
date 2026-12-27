import type { OnNavigate } from '$app/navigation';
import { untrack } from 'svelte';
import { istRuhig } from './albummomente.svelte.ts';
import { seiteKopieren, type Abbild, type Richtung } from './bausteine/abbild.ts';
import { browserfehlerSchicken } from './browserfehler.ts';

type Buehne = { seite: HTMLElement; flaeche: HTMLElement; istVerdeckt: () => boolean };

const AENDERN = '/bohnen/[id]/aendern';

let bevorstehender = $state.raw<OnNavigate>();
let fliegende = $state.raw<Abbild[]>([]);
let gezeigteRoute: string | null | undefined;

export const uebergang = {
	get laeuft() {
		return bevorstehender !== undefined || fliegende.length > 0;
	},
	angekommen(route: string | null | undefined): void {
		gezeigteRoute = route;
	},
	vorbereiten(navigation: OnNavigate, buehne: Buehne): (() => void) | undefined {
		bevorstehender = undefined;
		if (gezeigteRoute === undefined) gezeigteRoute = navigation.from?.route.id;
		const fliegenLassen = ohneZuStoeren(() =>
			brauchtUebergang(navigation) ? seiteKopieren(buehne.seite) : undefined
		);
		if (!fliegenLassen) return;
		const vergessen = () => {
			if (bevorstehender === navigation) bevorstehender = undefined;
		};
		bevorstehender = navigation;
		navigation.complete.catch(vergessen);
		return () => {
			if (bevorstehender !== navigation) return;
			ohneZuStoeren(() => {
				if (buehne.istVerdeckt()) return;
				starten(fliegenLassen(buehne.flaeche, richtungVon(navigation)));
			});
			vergessen();
		};
	},
	beenden(): void {
		untrack(() => fliegende.forEach(entfernen));
	}
};

function ohneZuStoeren<Ergebnis>(tun: () => Ergebnis): Ergebnis | undefined {
	try {
		return tun();
	} catch (fehler) {
		browserfehlerSchicken(fehler);
	}
}

function brauchtUebergang(navigation: OnNavigate): boolean {
	const hatDerBrowserGezeigt =
		navigation.type === 'popstate' && navigation.event?.hasUAVisualTransition;
	return navigation.to?.route.id !== gezeigteRoute && !hatDerBrowserGezeigt && !istRuhig();
}

function richtungVon(navigation: OnNavigate): Richtung {
	if (navigation.type === 'popstate') return navigation.delta < 0 ? 'zurueck' : 'vor';
	const { from, to } = navigation;
	const getroffen = navigation.type === 'link' ? navigation.event?.target : null;
	const link = getroffen instanceof Element ? getroffen.closest('a') : null;
	const fuehrtZurueck =
		to?.route.id === '/' ||
		from?.route.id === AENDERN ||
		link?.dataset.richtung === ('zurueck' satisfies Richtung);
	return fuehrtZurueck ? 'zurueck' : 'vor';
}

function starten(abbild: Abbild): void {
	fliegende = [...fliegende, abbild];
	const landen = () => entfernen(abbild);
	abbild.flug.finished.then(landen, landen);
}

function entfernen(abbild: Abbild): void {
	abbild.element.remove();
	fliegende = fliegende.filter((anderes) => anderes !== abbild);
}
