<script lang="ts">
	import { untrack } from 'svelte';
	import { on } from 'svelte/events';
	import { herkunftsanker } from '#lib/herkunftsanker.ts';
	import { kartenzahl, tafelbreite } from '#lib/kartenblick.ts';
	import { TREIBGUT } from '#lib/kartenflug.svelte.ts';
	import { istGrossregion, landname } from '#lib/laender.ts';
	import type {
		FoundBean,
		MapSpot,
		Postcard as Landpostkarte
	} from '#lib/server/beanCatalog/index.ts';
	import Bohnenkarte from './Bohnenkarte.svelte';
	import Knopf from './Knopf.svelte';
	import Schliessen from './Schliessen.svelte';
	import Winkel from './Winkel.svelte';
	import Postkarte, { type Auftritt } from './Postkarte.svelte';

	type Props = {
		ort: MapSpot;
		postkarte: Landpostkarte | undefined;
		auftritt: Auftritt;
		istSchmal: boolean;
		titelId?: string;
		onspringen: (herkunft: string) => void;
		onschliessen: () => void;
	};

	let {
		ort,
		postkarte,
		auftritt,
		istSchmal,
		titelId = 'landtafel-titel',
		onspringen,
		onschliessen
	}: Props = $props();

	let tafel: HTMLElement;
	let ueberschrift: HTMLHeadingElement;
	let umgedrehte = $state<{ land: string; bohneId: number }>();

	const land = $derived(ort.country);
	const istTreibgut = $derived(land === TREIBGUT);

	$effect(obenAnfangen);

	function obenAnfangen() {
		void land;
		if (untrack(() => istSchmal)) tafel.scrollTop = 0;
		fokussieren();
	}

	export function fokussieren(): void {
		ueberschrift.focus({ preventScroll: true });
	}

	function herkunftslinksAbfangen(tafel: HTMLElement) {
		return on(tafel, 'click', (ereignis) => {
			const { target, metaKey, ctrlKey, shiftKey } = ereignis;
			const link = target instanceof Element && target.closest('a');
			if (!link || metaKey || ctrlKey || shiftKey) return;
			const ziel = ort.beans
				.flatMap(({ origin: herkunft }) => herkunft)
				.find((herkunft) => herkunftsanker(herkunft) === link.hash);
			if (!ziel) return;
			ereignis.preventDefault();
			onspringen(ziel);
		});
	}
</script>

<aside
	aria-labelledby={titelId}
	style:--breite="{tafelbreite(kartenzahl(ort, postkarte !== undefined))}rem"
	{@attach (element: HTMLElement) => {
		tafel = element;
	}}
	{@attach herkunftslinksAbfangen}
>
	<header>
		<div class="titel">
			<h2
				id={titelId}
				tabindex="-1"
				{@attach (element: HTMLHeadingElement) => {
					ueberschrift = element;
				}}
			>
				{#if istGrossregion(land)}
					{#each landname(land).split(/(?=amerika$)/) as wortteil (wortteil)}
						<span class="wortteil">{wortteil}</span>
					{/each}
				{:else}
					{istTreibgut ? 'Treibgut' : landname(land)}
				{/if}
			</h2>
		</div>
		<Schliessen onclick={onschliessen} />
	</header>
	{#if istTreibgut}
		<p>Auf der Tüte steht keine Herkunft.</p>
	{:else if istGrossregion(land)}
		<p>Genauer steht es nicht auf der Tüte.</p>
	{:else if ort.beans.length === 0}
		<p>Von hier war noch keine Tüte da.</p>
	{/if}
	{#if ort.beans.length > 0 || postkarte}
		{#key land}
			<ul>
				{@render karten(ort.beans.slice(0, 1))}
				{#if postkarte}
					<li>
						<div class="karte"><Postkarte {postkarte} {auftritt} /></div>
					</li>
				{/if}
				{@render karten(ort.beans.slice(1))}
			</ul>
		{/key}
	{/if}
</aside>

{#snippet karten(gezeigte: FoundBean[])}
	{#each gezeigte as bohne (bohne.id)}
		{const andere = $derived(bohne.origin.filter((herkunft) => herkunft !== land))}
		<li>
			<div class="karte">
				<Bohnenkarte
					{bohne}
					umgedreht={umgedrehte?.land === land && umgedrehte.bohneId === bohne.id}
					onumdrehen={(umgedreht) => {
						umgedrehte = umgedreht ? { land, bohneId: bohne.id } : undefined;
					}}
				>
					{#snippet knoepfe()}
						<Knopf klein leise href="/bohnen/{bohne.id}">Zur Karte</Knopf>
					{/snippet}
				</Bohnenkarte>
			</div>
			{#if andere.length > 0}
				<p class="auch">
					Auch in
					{#each andere as herkunft (herkunft)}
						<button type="button" onclick={() => onspringen(herkunft)}>
							{landname(herkunft)}<Winkel />
						</button>
					{/each}
				</p>
			{/if}
		</li>
	{/each}
{/snippet}

<style>
	aside {
		--luft: 1.25rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
		width: min(var(--breite), 100vw - 21rem);
		max-height: calc(100% - 1.5rem);
		margin-right: 1.5rem;
		padding: var(--luft);
		overflow: hidden auto;
		overscroll-behavior: contain;
		border-radius: 2.5rem;
		background: light-dark(var(--band), var(--tief));
		color: var(--auf-band);
		line-height: 1.2;
	}

	header {
		display: flex;
		align-items: center;
		gap: 1rem;
	}

	.titel {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 1rem;
		min-width: 0;
	}

	h2 {
		min-width: 0;
		margin: 0;
		font: 700 1.75rem / 1.05 var(--kopf);
		hyphens: auto;
		overflow-wrap: anywhere;
	}

	.wortteil {
		hyphens: manual;

		& + &::before {
			content: '\ad';
			content: '\ad' / '';
		}
	}

	aside :is(button, :global(a), :global(.vorn)):focus-visible {
		outline-color: currentColor;
	}

	ul {
		display: grid;
		flex: none;
		grid-template-rows: 1fr auto;
		grid-auto-flow: column;
		grid-auto-columns: 14.5rem;
		gap: 0.75rem 1.25rem;
		margin: -0.5rem calc(-1 * var(--luft)) calc(-1 * var(--luft));
		padding: 0.5rem var(--luft) var(--luft);
		overflow: auto hidden;
		overscroll-behavior-x: contain;
		list-style: none;
	}

	li {
		display: grid;
		grid-row: span 2;
		grid-template: subgrid / minmax(0, 1fr);
	}

	.karte {
		zoom: 0.9;
	}

	.auch {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 0.75rem;
		min-height: 2.75rem;
		font-size: 1.125rem;

		& button {
			display: inline-flex;
			align-items: center;
			min-height: 2.75rem;
			padding: 0;
			border: 0;
			background: none;
			color: inherit;
			font: inherit;
			font-weight: 800;
			cursor: pointer;
			touch-action: manipulation;
		}
	}

	@media (width < 700px) {
		aside {
			--luft: max(1rem, env(safe-area-inset-left), env(safe-area-inset-right));
			--kartenbreite: min(100%, max(17rem, (100dvh - 15.5rem) * 0.8));
			--von-rechts: 0;
			--von-unten: 100%;
			--schwung: 1;
			width: 100%;
			height: 100dvh;
			max-height: none;
			margin: 0;
			padding: 0 var(--luft) max(var(--luft), env(safe-area-inset-bottom));
			border-radius: 0;
			scroll-padding-top: 6rem;
		}

		header {
			position: sticky;
			top: 0;
			z-index: 1;
			margin: 0 calc(-1 * var(--luft)) -0.5rem;
			padding: max(1rem, env(safe-area-inset-top)) var(--luft) 0.5rem;
			background: inherit;
		}

		ul {
			grid-template: none / var(--kartenbreite);
			grid-auto-flow: row;
			justify-content: center;
			overflow: visible;
		}

		li {
			display: block;
		}

		.karte {
			zoom: 1;
		}
	}

	@media (width >= 700px) {
		ul:has(> li:only-child) {
			grid-auto-columns: 100%;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		aside {
			animation: hereinschieben 0.45s cubic-bezier(0.2, 0.9, 0.3, var(--schwung, 1.05)) backwards;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		aside {
			animation: einblenden 0.25s;
		}
	}

	@keyframes hereinschieben {
		from {
			transform: translate(var(--von-rechts, 110%), var(--von-unten, 0));
		}
	}

	@keyframes einblenden {
		from {
			opacity: 0;
		}
	}
</style>
