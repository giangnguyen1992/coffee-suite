<script lang="ts">
	import { nachtragsweg } from '#lib/nachtragsweg.svelte.ts';
	import type { Dran } from '#lib/server/theke/index.ts';
	import { VERBINDUNGSSAETZE } from '#lib/waage/verbindungssaetze.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import Knopf from './Knopf.svelte';

	let { dran, ansage }: { dran: Dran; ansage: string } = $props();

	const waage = waageHolen();

	const verbindung = $derived(waage.zustand.verbindung);
	const satz = $derived(VERBINDUNGSSAETZE[verbindung]);
	const waageFehlt = $derived(verbindung === 'sucht' || satz !== undefined);
</script>

<div class="band">
	<div role="status">
		{#if waageFehlt}
			<p class="gross">Waage einschalten</p>
			<p class="oder">
				{#if satz}
					{satz} Wähl sie aus oder tipp nach dem Shot „Shot fertig“.
				{:else}
					Oder ohne: mahlen, einspannen, starten, dann „Shot fertig“ tippen.
				{/if}
			</p>
		{:else}
			<p>{ansage}</p>
		{/if}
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
		margin-bottom: 0.25rem;
		font: 700 clamp(2rem, 1.5rem + 2.2vw, 3.5rem) / 1 var(--kopf);
	}

	.oder {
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
