<script lang="ts">
	import { KAUFURTEILE, URTEILSSTIMMUNG } from '#lib/geschmackssaetze.ts';
	import type { Kaufzeile } from '#lib/server/zeugnisstand.ts';
	import Figur from './Figur.svelte';

	let { zeile }: { zeile: Kaufzeile } = $props();

	const { kuerzel, name, figur, packungId, kaufurteil, zuletzt } = $derived(zeile);
</script>

<a href="/zeugnis/{packungId}?person={kuerzel}">
	<span class="figurbild">
		<Figur {figur} stimmung={kaufurteil ? URTEILSSTIMMUNG[kaufurteil] : 'wartet'} still />
	</span>
	<span>
		<span class="versteckt">{name}:</span>
		<span class="urteil">{kaufurteil ? KAUFURTEILE[kaufurteil] : 'Zeugnis geben'}</span>
		{#if zuletzt}<small>zuletzt: {KAUFURTEILE[zuletzt]}</small>{/if}
	</span>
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
		text-decoration: underline;
		text-underline-offset: 0.2em;
	}

	small {
		display: block;
		font-size: 0.8125em;
	}

	.versteckt {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}
</style>
