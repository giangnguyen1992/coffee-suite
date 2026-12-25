import { untrack } from 'svelte';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { alsGesehenEintragen, gesehenAbgleichen, type Moment as Feier } from './gesehen.ts';
import type { Platz } from './server/bohnenkatalog/index.ts';

export type Moment = 'wartet' | 'laeuft' | 'gefeiert';
type Kaffeeland = Pick<Platz, 'land' | 'erdteil' | 'bohnen'>;
type Zaehlung = Platz['erdteil'] | typeof ALLE;
type Ablauf = { feier: Feier; dauer: number; abstand: number; beimBeginn?: (land: string) => void };
type Lage = { plaetze: Kaffeeland[]; darfFeiern: (land: string) => boolean };

export const ALLE = 'alle';
const DAUER = 2300;
const ABSTAND = 700;
const AUFSCHLAG = 950;
const WEITESTER_NACHBAR = 480;

export const istRuhig = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function albummomenteErzeugen(lesen: () => { plaetze: Platz[]; istFrei: boolean }) {
	const sichtbare = new SvelteSet<string>();
	let beobachter: IntersectionObserver | undefined;

	const momente = landmomenteErzeugen(
		{ feier: 'album', dauer: DAUER, abstand: ABSTAND, beimBeginn: nachbarnWackeln },
		() => {
			const { plaetze, istFrei } = lesen();
			return { plaetze, darfFeiern: (land) => istFrei && sichtbare.has(`land-${land}`) };
		}
	);

	function sichtbareMerken(eintraege: IntersectionObserverEntry[]) {
		for (const { target, isIntersecting } of eintraege) {
			if (isIntersecting) sichtbare.add(target.id);
			else sichtbare.delete(target.id);
		}
	}

	return Object.assign(momente, {
		beobachten(platz: HTMLElement) {
			beobachter ??= new IntersectionObserver(sichtbareMerken, { threshold: 0.6 });
			beobachter.observe(platz);
			return () => {
				beobachter?.unobserve(platz);
				sichtbare.delete(platz.id);
			};
		}
	});
}

export function landmomenteErzeugen(
	{ feier, dauer, abstand, beimBeginn }: Ablauf,
	lesen: () => Lage
) {
	const momente = new SvelteMap<string, Moment>();
	const spruenge = new SvelteMap<Zaehlung, number>();
	let erstesNeues = $state<string>();
	let holtLuft = $state(false);

	const gesammelte = $derived(lesen().plaetze.filter(({ bohnen }) => bohnen.length > 0));
	const naechster = $derived.by(() => {
		const { darfFeiern } = lesen();
		if (holtLuft) return;
		return gesammelte.find(({ land }) => momente.get(land) === 'wartet' && darfFeiern(land));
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
		const neue = gesehenAbgleichen(feier, laender);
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

	function feiern({ land, erdteil }: Kaffeeland) {
		if (!alsGesehenEintragen(feier, land)) return void momente.delete(land);
		const wartende = gesammelte.filter((platz) => momente.get(platz.land) === 'wartet');
		const inDerTafel = wartende.filter((platz) => platz.erdteil === erdteil);
		if (!spruenge.has(ALLE)) spruenge.set(ALLE, wartende.length);
		if (!spruenge.has(erdteil)) spruenge.set(erdteil, inDerTafel.length);
		momente.set(land, 'laeuft');
		if (!istRuhig()) beimBeginn?.(land);

		holtLuft = true;
		setTimeout(() => (holtLuft = false), abstand);
		setTimeout(() => {
			if (momente.has(land)) momente.set(land, 'gefeiert');
		}, dauer);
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
