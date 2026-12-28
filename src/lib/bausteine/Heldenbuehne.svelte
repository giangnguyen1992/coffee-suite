<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Figur, Stimmung } from '#lib/figuren.ts';
	import type { Dran } from '#lib/server/theke/index.ts';
	import Buehne from './Buehne.svelte';
	import FigurBild from './Figur.svelte';
	import Gefaess from './Gefaess.svelte';
	import Zurueck from './Zurueck.svelte';

	type Props = {
		figur: Figur;
		stimmung?: Stimmung;
		dran: Dran;
		rezepte?: string;
		knapp?: boolean;
		klebt?: boolean;
		children: Snippet;
		band: Snippet;
	};

	let {
		figur,
		stimmung,
		dran,
		rezepte,
		knapp = false,
		klebt = false,
		children,
		band
	}: Props = $props();
</script>

<Buehne schmal {klebt} {band}>
	{#snippet grund()}
		<div class={['bereit', { knapp, klebt }]}>
			<header><Zurueck href="/">Start</Zurueck></header>
			<div class="held">
				{#if rezepte}
					<a href={rezepte} aria-label="Meine Rezepte">{@render bild()}</a>
				{:else}
					{@render bild()}
				{/if}
				<div class="gefaess"><Gefaess getraenk={dran.getraenk} /></div>
			</div>
			<div class="rezept">{@render children()}</div>
		</div>
	{/snippet}
</Buehne>

{#snippet bild()}
	<FigurBild {figur} {stimmung} gleit={dran.kuerzel} />
{/snippet}

<style>
	.bereit {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto auto 1fr;
		place-self: stretch;
		justify-items: center;
		gap: 1.25rem;
		text-align: center;
	}

	header {
		justify-self: start;
	}

	.held {
		position: relative;

		& :global(.figur) {
			height: clamp(8rem, 22dvh, 12rem);
		}
	}

	.held a {
		display: block;
		border-radius: 2rem;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.gefaess {
		pointer-events: none;
		position: absolute;
		right: -22%;
		bottom: -3%;
		height: 40%;
		rotate: 5deg;

		& > :global(svg) {
			height: 100%;
		}
	}

	.rezept {
		align-self: center;
		min-width: 0;
		max-width: 100%;

		& > :global(h1) {
			font-size: clamp(2.125rem, 1.6rem + 2.2vw, 3.5rem);
		}
	}

	.knapp .rezept > :global(h1) {
		font-size: clamp(1.875rem, 1.2rem + 1.9vw, 2.875rem);
	}

	@media (width < 700px) {
		.klebt {
			--abzug: 3.5rem;
			grid-template-rows: auto 1fr;
			row-gap: 0.75rem;

			&:has(:global(.vorschlag)) {
				--abzug: 6rem;
			}

			& header,
			& .held {
				grid-area: 1 / 1;
			}

			& .held :global(.figur) {
				height: clamp(5rem, 22dvh - var(--abzug), 8.5rem);
			}
		}
	}

	@media (width >= 700px) {
		.bereit {
			grid-template-columns: minmax(0, 0.55fr) minmax(0, 1fr);
			grid-template-rows: auto 1fr;
			gap: 1rem clamp(1.5rem, 5vw, 4.5rem);
			text-align: left;
		}

		header {
			grid-column: 1 / -1;
		}

		.held {
			align-self: center;

			& :global(.figur) {
				height: clamp(11rem, min(28vw, 46dvh), 22rem);
			}
		}
	}
</style>
