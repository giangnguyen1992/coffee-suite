<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Stimmung } from '#lib/figuren.ts';
	import type { Zeugnisperson } from '#lib/server/zeugnisstand.ts';
	import type { Antwort, Feld, Punkt, Richtung, Zeugnisweg } from '#lib/zeugnisweg.svelte.ts';
	import FigurBild from './Figur.svelte';

	type Props = {
		person: Zeugnisperson;
		platz: Feld | 'bank';
		stimmung: Stimmung;
		name: string;
		still: boolean;
		weg: Zeugnisweg;
		zielBei: (fuesse: Punkt, zeiger: Punkt) => Antwort | undefined;
		worteZu: (person: Zeugnisperson, antwort: Antwort) => string;
		gezogen: (ueber: Antwort | undefined) => void;
		losgelassen: (person: Zeugnisperson, ziel: Antwort | undefined) => void;
		antippen: (person: Zeugnisperson) => void;
		children?: Snippet;
	};
	type Griff = {
		zeiger: number;
		von: Punkt;
		fuesse: Punkt;
		lupfen: number;
		loslassen: () => void;
	};

	let {
		person,
		platz,
		stimmung,
		name,
		still,
		weg,
		zielBei,
		worteZu,
		gezogen,
		losgelassen,
		antippen,
		children
	}: Props = $props();

	const ZITTERN = 6;
	const LUPFEN = 40;
	const ZURUECK = 260;
	const RICHTUNGEN: Partial<Record<string, Richtung>> = {
		ArrowLeft: { rechts: -1, hoch: 0 },
		ArrowRight: { rechts: 1, hoch: 0 },
		ArrowUp: { rechts: 0, hoch: 1 },
		ArrowDown: { rechts: 0, hoch: -1 }
	};

	let knopf: HTMLElement;
	let griff: Griff | undefined;
	let zug = $state.raw<{ weg: Punkt; fuesse: Punkt; ueber: Antwort | undefined }>();

	const feld = $derived.by((): Feld => {
		if (platz !== 'bank') return platz;
		return weg.schritt === 'treppe' ? 'treppe' : 'karte';
	});

	onDestroy(() => griff?.loslassen());

	function greifen(ereignis: PointerEvent) {
		if (ereignis.button !== 0 || griff) return;
		const { left, width, bottom } = (knopf.firstElementChild ?? knopf).getBoundingClientRect();
		griff = {
			zeiger: ereignis.pointerId,
			von: { x: ereignis.clientX, y: ereignis.clientY },
			fuesse: { x: left + width / 2, y: bottom },
			lupfen: ereignis.pointerType === 'mouse' ? 0 : LUPFEN,
			loslassen: weg.greifen()
		};
		knopf.setPointerCapture(ereignis.pointerId);
	}

	function ziehen({ pointerId, clientX, clientY }: PointerEvent) {
		if (griff?.zeiger !== pointerId) return;
		const { von, fuesse, lupfen } = griff;
		const strecke = { x: clientX - von.x, y: clientY - von.y };
		if (!zug) {
			if (Math.hypot(strecke.x, strecke.y) < ZITTERN) return;
			weg.verwerfen();
			weg.antippen(person.kuerzel);
		}
		const versatz = { x: strecke.x, y: strecke.y - lupfen };
		const stehen = { x: fuesse.x + versatz.x, y: fuesse.y + versatz.y };
		const ueber = zielBei(stehen, { x: clientX, y: clientY });
		zug = { weg: versatz, fuesse: stehen, ueber };
		gezogen(ueber);
	}

	function loslassen({ pointerId, type }: PointerEvent) {
		if (griff?.zeiger !== pointerId) return;
		griff.loslassen();
		griff = undefined;
		if (!zug) return;
		const { weg: versatz, ueber } = zug;
		const ziel = type === 'pointerup' ? ueber : undefined;
		zug = undefined;
		gezogen(undefined);
		losgelassen(person, ziel);
		if (ziel || prefersReducedMotion.current) return;
		knopf.animate([{ translate: `${versatz.x}px ${versatz.y}px` }, { translate: '0px 0px' }], {
			duration: ZURUECK,
			easing: 'ease-out'
		});
	}

	function tasten(ereignis: KeyboardEvent) {
		if (ereignis.altKey || ereignis.ctrlKey || ereignis.metaKey) return;
		const richtung = RICHTUNGEN[ereignis.key];
		const istUnterwegs = weg.versuch?.kuerzel === person.kuerzel;
		if (richtung) weg.bewegen(person.kuerzel, feld, richtung);
		else if (ereignis.key === 'Enter' && istUnterwegs) weg.abstellen();
		else if (ereignis.key === 'Escape' && istUnterwegs) weg.verwerfen();
		else return;
		ereignis.preventDefault();
	}
</script>

<button
	class={['zeugnisfigur', platz, { gezogen: zug, dran: weg.dran.kuerzel === person.kuerzel }]}
	type="button"
	data-platz="{platz} {person.kuerzel}"
	aria-label={name}
	aria-pressed={weg.dran.kuerzel === person.kuerzel}
	style:translate={zug && `${zug.weg.x}px ${zug.weg.y}px`}
	onpointerdown={greifen}
	onpointermove={ziehen}
	onpointerup={loslassen}
	onpointercancel={loslassen}
	onlostpointercapture={loslassen}
	onclick={() => antippen(person)}
	onkeydown={tasten}
	onblur={() => {
		if (weg.versuch?.kuerzel === person.kuerzel) weg.verwerfen();
	}}
	{@attach (element: HTMLElement) => {
		knopf = element;
	}}
>
	<span class="bild">
		<FigurBild figur={person.figur} stimmung={zug ? 'laeuft' : stimmung} {still} />
	</span>
	{#if zug}
		{#if zug.ueber}
			<span
				class={['worte', { tief: zug.fuesse.y < 160 }]}
				style:--anteil={zug.fuesse.x / innerWidth}
			>
				{worteZu(person, zug.ueber)}
			</span>
		{/if}
	{:else}
		{@render children?.()}
	{/if}
</button>

<style>
	.zeugnisfigur {
		position: relative;
		display: grid;
		justify-items: center;
		padding: 0;
		border: 0;
		border-radius: 1.5rem;
		background: none;
		color: inherit;
		cursor: grab;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		-webkit-tap-highlight-color: transparent;
	}

	.bild {
		display: block;
		height: var(--figurhoehe);

		& > :global(.figur) {
			height: 100%;
		}
	}

	.karte,
	.treppe {
		--breite: calc(var(--figurhoehe) * 0.932);
		width: var(--breite);
	}

	.karte {
		--naehe: max(0px, var(--breite) * 0.8 - var(--dx) * 100cqw);
		--deckung: max(0px, var(--figurhoehe) * 0.8 - var(--dy) * 100cqh);
		--schub: min(var(--naehe) / 2, var(--deckung) * 9);
		--vom-rand: calc(
			max(0px, var(--schub) - var(--links) * 100cqw) -
				max(0px, var(--schub) - (1 - var(--rechts)) * 100cqw)
		);
		position: absolute;
		left: calc(var(--x) * 100cqw + var(--seite) * var(--schub) + var(--vom-rand));
		bottom: calc(var(--y) * 100cqh);
		margin-left: calc(var(--breite) / -2);

		&:not(.gezogen)::before {
			content: '';
			position: absolute;
			bottom: -0.25rem;
			z-index: 3;
			width: 55%;
			height: 0.75rem;
			border-radius: 50%;
			background: #1c134040;
		}

		& .bild {
			position: relative;
			z-index: 3;
		}
	}

	.treppe {
		position: relative;
		left: calc(var(--seite) * var(--breite) * 0.5);
	}

	.gezogen {
		z-index: 5;
		cursor: grabbing;
	}

	.worte {
		position: absolute;
		left: 50%;
		bottom: calc(100% + 0.375rem);
		width: max-content;
		max-width: 15rem;
		padding: 0.5rem 0.875rem 0.5625rem;
		border-radius: 1.25rem;
		background: #1c1340;
		color: #fff6ea;
		font: 700 clamp(1rem, 0.85rem + 0.6vw, 1.375rem) / 1.15 var(--text);
		overflow-wrap: anywhere;
		translate: calc(var(--anteil) * -100%);
		pointer-events: none;
	}

	.tief {
		top: calc(100% + 0.5rem);
		bottom: auto;
	}
</style>
