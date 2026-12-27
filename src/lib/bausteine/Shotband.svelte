<script lang="ts">
	import { nachtragsweg } from '#lib/nachtragsweg.svelte.ts';
	import type { Dran } from '#lib/server/theke/index.ts';
	import { VERBINDUNGSSAETZE } from '#lib/waage/verbindungssaetze.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import Knopf from './Knopf.svelte';

	let { dran }: { dran: Dran } = $props();

	const waage = waageHolen();

	const verbindung = $derived(waage.zustand.verbindung);
	const satz = $derived(VERBINDUNGSSAETZE[verbindung]);
	const waageFehlt = $derived(verbindung === 'sucht' || satz !== undefined);
</script>

<div class="band">
	<div role="status">
		{#if waageFehlt}<p class="gross">Waage einschalten</p>{/if}
		{#if satz}<p class="warum">{satz}</p>{/if}
	</div>
	<div class="knoepfe">
		{#if satz}
			<Knopf leise onclick={() => void waage.verbinden()}>Waage auswählen</Knopf>
		{/if}
		<Knopf onclick={() => nachtragsweg.shotFertig(dran)}>Shot fertig</Knopf>
	</div>
</div>

<style>
	.band {
		display: grid;
		gap: 0.75rem 2rem;
		padding-top: clamp(2.25rem, 1.5rem + 3.2vw, 5rem);
		text-wrap: balance;
	}

	.gross {
		font: 700 clamp(1.75rem, 1.4rem + 1.6vw, 3rem) / 1.1 var(--kopf);
	}

	.warum {
		font-size: 0.8em;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		margin-bottom: 0.5rem;
	}

	@media (width >= 700px) {
		.band {
			grid-template-columns: 1fr auto;
			align-items: center;
		}
	}
</style>
