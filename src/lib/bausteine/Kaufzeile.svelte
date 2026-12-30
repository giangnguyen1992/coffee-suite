<script lang="ts">
	import { KAUFURTEILE, URTEILSSTIMMUNG } from '#lib/geschmackssaetze.ts';
	import type { Kaufzeile } from '#lib/server/zeugnisstand.ts';
	import Figur from './Figur.svelte';
	import Winkel from './Winkel.svelte';

	let { zeile }: { zeile: Kaufzeile } = $props();

	const {
		initial: kuerzel,
		name,
		figur,
		bagId: packungId,
		rebuyVerdict: kaufurteil,
		previousVerdict: zuletzt
	} = $derived(zeile);
</script>

<a href="/zeugnis/{packungId}?person={kuerzel}">
	<span class="figurbild">
		<Figur {figur} stimmung={kaufurteil ? URTEILSSTIMMUNG[kaufurteil] : 'wartet'} klein />
	</span>
	<span>
		<span class="versteckt">{name}:</span>
		<span class="urteil">{kaufurteil ? KAUFURTEILE[kaufurteil] : 'Zeugnis geben'}</span>
		{#if zuletzt}<small>zuletzt: {KAUFURTEILE[zuletzt]}</small>{/if}
	</span>
	<Winkel />
</a>

<style>
	a {
		display: flex;
		align-items: center;
		gap: 0.625rem;
		min-height: 3rem;
		border-radius: 1rem;
		color: inherit;
		line-height: 1.15;
		text-decoration: none;
		touch-action: manipulation;
	}

	a:focus-visible {
		outline-color: currentColor;
	}

	.figurbild {
		flex: none;
		width: 3rem;
		padding: 0.125rem 0.25rem 0;
		border-radius: 1rem;
		background: color-mix(in srgb, currentColor, transparent 86%);
	}

	.urteil {
		font-weight: 800;
	}

	small {
		display: block;
		font-size: 0.8125em;
	}
</style>
