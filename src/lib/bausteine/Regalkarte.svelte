<script lang="ts">
	import type { Gefundene } from '#lib/server/bohnenkatalog/index.ts';
	import Roestgrad from './Roestgrad.svelte';

	let { bohne }: { bohne: Gefundene } = $props();

	const istOffen = $derived(bohne.zustand === 'offen');
	const nenntVorrat = $derived(bohne.imSchrank > (istOffen ? 0 : 1));
</script>

<a
	id="bohne-{bohne.id}"
	href="/bohnen/{bohne.id}/aendern"
	style:background="var(--pastell-{bohne.pastellfarbe})"
>
	{#if istOffen}<strong class="aufkleber">offen</strong>{/if}
	{#if bohne.roesterei}<span class="roesterei">{bohne.roesterei}</span>{/if}
	<b>{bohne.name}</b>
	<Roestgrad roestgrad={bohne.roestgrad} />
	{#if bohne.geschmackswoerter.length > 0}
		<span class="geschmack">{bohne.geschmackswoerter.slice(0, 3).join(', ')}</span>
	{/if}
	{#if nenntVorrat}<span class="vorrat">{bohne.imSchrank} im Schrank</span>{/if}
</a>

<style>
	a {
		position: relative;
		display: grid;
		align-content: start;
		justify-items: start;
		gap: 0.375rem;
		height: 100%;
		padding: 1.25rem;
		border-radius: 1.875rem;
		box-shadow: 0 0.5rem 0 #0000002b;
		color: var(--auf-g);
		font-size: clamp(1.0625rem, 0.95rem + 0.4vw, 1.3125rem);
		line-height: 1.2;
		overflow-wrap: anywhere;
		text-decoration: none;
		touch-action: manipulation;
		scroll-margin: 2rem;
	}

	a:focus {
		outline: 0.3125rem solid var(--tinte);
		outline-offset: 0.25rem;
	}

	b {
		font: 700 clamp(1.625rem, 1.4rem + 0.8vw, 2.125rem) / 1.1 var(--kopf);
		hyphens: auto;
	}

	.aufkleber {
		position: absolute;
		top: -0.5rem;
		right: 0.75rem;
		padding: 0.875rem 0.75rem;
		border-radius: 50%;
		background: var(--haupt);
		color: var(--auf-haupt);
		font: 700 1.375rem / 1 var(--kopf);
		rotate: 12deg;
	}

	.aufkleber + * {
		padding-right: 4.5rem;
	}

	.vorrat {
		margin-top: 0.25rem;
		padding: 0.25rem 0.75rem;
		border-radius: 1rem;
		background: color-mix(in srgb, var(--auf-g), transparent 88%);
	}
</style>
