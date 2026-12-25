<script lang="ts">
	import { nachtragsweg } from '#lib/nachtragsweg.svelte.ts';
	import type { Dran } from '#lib/server/theke/index.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import Knopf from './Knopf.svelte';

	let { dran, ansage }: { dran: Dran; ansage: string } = $props();

	const waage = waageHolen();

	const verbindung = $derived(waage.zustand.verbindung);
	const waageFehlt = $derived(verbindung === 'sucht' || verbindung === 'auswahl');
</script>

<div class="band">
	<div role="status">
		{#if waageFehlt}
			<p class="gross">Waage einschalten</p>
			<p class="oder">Oder ohne: mahlen, einspannen, starten, dann „Shot fertig“ tippen.</p>
		{:else}
			<p>{ansage}</p>
		{/if}
	</div>
	<div class="knoepfe">
		{#if verbindung === 'auswahl'}
			<Knopf leise onclick={() => void waage.verbinden()}>Waage auswählen</Knopf>
		{/if}
		<Knopf leise={verbindung === 'verbunden'} onclick={() => nachtragsweg.shotFertig(dran)}>
			Shot fertig
		</Knopf>
	</div>
</div>

<style>
	.band {
		display: grid;
		gap: 0.75rem 2rem;
		padding-top: clamp(2.25rem, 2rem + 1vw, 2.75rem);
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
