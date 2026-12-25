import { untrack } from 'svelte';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { alsGesehenEintragen, gesehenAbgleichen } from './gesehen.ts';
import type { Platz } from './server/bohnenkatalog/index.ts';

export type Moment = 'wartet' | 'laeuft' | 'gefeiert';
type Zaehlung = Platz['erdteil'] | typeof ALLE;

export const ALLE = 'alle';
const DAUER = 2300;
const ABSTAND = 700;
const AUFSCHLAG = 950;
const WEITESTER_NACHBAR = 480;

export const istRuhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function albummomenteErzeugen(lesen: () => { plaetze: Platz[]; istFrei: boolean }) {
	const momente = new SvelteMap<string, Moment>();
	const spruenge = new SvelteMap<Zaehlung, number>();
	const sichtbare = new SvelteSet<string>();
	let erstesNeues = $state<string>();
	let holtLuft = $state(false);
	let beobachter: IntersectionObserver | undefined;

	const gesammelte = $derived(lesen().plaetze.filter(({ bohnen }) => bohnen.length > 0));
	const naechster = $derived.by(() => {
		if (holtLuft || !lesen().istFrei) return;
		return gesammelte.find(
			({ land }) => momente.get(land) === 'wartet' && sichtbare.has(`land-${land}`)
		);
	});

	$effect(neueFinden);
	$effect(naechstenFeiern);

	function neueFinden() {
		const laender = gesammelte.map(({ land }) => land);
		untrack(() => einreihen(laender));
	}

	function naechstenFeiern() {
		const platz = naechster;
		if (platz) untrack(() => feiern(platz));
	}

	function einreihen(laender: string[]) {
		const neue = gesehenAbgleichen('album', laender);
		for (const [land, moment] of momente) {
			const istUeberholt = moment === 'wartet' && !neue.includes(land);
			if (istUeberholt || !laender.includes(land)) momente.delete(land);
		}
		const dazugekommene = neue.filter((land) => !momente.has(land));
		if (dazugekommene.length === 0) return;
		for (const land of dazugekommene) momente.set(land, 'wartet');
		spruenge.clear();
		erstesNeues = dazugekommene[0];
	}

	function feiern({ land, erdteil }: Platz) {
		if (!alsGesehenEintragen('album', land)) return void momente.delete(land);
		const wartende = gesammelte.filter((platz) => momente.get(platz.land) === 'wartet');
		const inDerTafel = wartende.filter((platz) => platz.erdteil === erdteil);
		if (!spruenge.has(ALLE)) spruenge.set(ALLE, wartende.length);
		if (!spruenge.has(erdteil)) spruenge.set(erdteil, inDerTafel.length);
		momente.set(land, 'laeuft');
		if (!istRuhig()) nachbarnWackeln(land);

		holtLuft = true;
		setTimeout(() => (holtLuft = false), ABSTAND);
		setTimeout(() => {
			if (momente.has(land)) momente.set(land, 'gefeiert');
		}, DAUER);
	}

	function sichtbareMerken(eintraege: IntersectionObserverEntry[]) {
		for (const { target, isIntersecting } of eintraege) {
			if (isIntersecting) sichtbare.add(target.id);
			else sichtbare.delete(target.id);
		}
	}

	return {
		von: (land: string) => momente.get(land),
		sprung: (zaehlung: Zaehlung) => spruenge.get(zaehlung),
		get laeuft() {
			return [...momente.values()].includes('laeuft');
		},
		get erstesNeues() {
			return erstesNeues;
		},
		gezeigt() {
			erstesNeues = undefined;
		},
		beobachten(platz: HTMLElement) {
			beobachter ??= new IntersectionObserver(sichtbareMerken, { threshold: 0.6 });
			beobachter.observe(platz);
			return () => {
				beobachter?.unobserve(platz);
				sichtbare.delete(platz.id);
			};
		}
	};
}

function nachbarnWackeln(land: string) {
	const mitte = document.getElementById(`land-${land}`)?.getBoundingClientRect();
	if (!mitte) return;
	const nachbarn = `[id^="land-"]:not(#land-${land})`;
	const zuSehen = `${nachbarn} svg.leer, ${nachbarn}:not(.wartet) svg.sticker`;
	for (const nachbar of document.querySelectorAll(zuSehen)) {
		const { left, top } = nachbar.getBoundingClientRect();
		const weite = Math.hypot(left - mitte.left, top - mitte.top);
		if (weite > WEITESTER_NACHBAR) continue;
		const wucht = 5 * (1 - weite / 600);
		nachbar.animate(
			[
				{ transform: 'none' },
				{ transform: `translateY(${-0.14 * wucht}rem) rotate(${-wucht}deg)`, offset: 0.3 },
				{ transform: `rotate(${0.6 * wucht}deg)`, offset: 0.65 },
				{ transform: 'none' }
			],
			{ duration: 420, delay: AUFSCHLAG + weite / 2, easing: 'ease-out' }
		);
	}
}
