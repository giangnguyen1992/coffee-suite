<script lang="ts">
	import { ergebnissatz, versionstitel } from '#lib/rezeptsaetze.ts';
	import type { Versionsangaben } from '#lib/server/rezeptstand.ts';
	import Krone from './Krone.svelte';
	import VonClaude from './VonClaude.svelte';
	import Winkel from './Winkel.svelte';

	let { angaben }: { angaben: Versionsangaben } = $props();
</script>

<span class="angaben">
	<span class="punkt">
		{#if angaben.istBeste}<span class="krone"><Krone /></span>{/if}
		<span class="versteckt">Version</span>
		{angaben.nummer}<span class="versteckt">{angaben.istBeste ? ', die beste' : ''}:</span>
	</span>
	<span class="text">
		<b>{versionstitel(angaben)}</b>
		{#if angaben.ergebnis !== 'start'}<span>{ergebnissatz(angaben.ergebnis)}</span>{/if}
		{#if angaben.ergebnisVonClaude}<VonClaude />{/if}
	</span>
	<Winkel />
</span>

<style>
	.angaben {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 1rem;
	}

	.punkt {
		position: relative;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		margin-top: 0.5rem;
		border-radius: 50%;
		background: var(--kaffee);
		color: var(--milch);
		font: 700 1.5rem / 1 var(--kopf);
	}

	.krone {
		position: absolute;
		bottom: calc(100% - 0.75rem);
		width: 2.125rem;
	}

	.text {
		display: grid;
		gap: 0.125rem;
		min-width: 0;
		overflow-wrap: anywhere;

		& > span {
			font-size: max(1rem, 0.8em);
		}
	}

	b {
		font: 700 clamp(1.1875rem, 1rem + 0.8vw, 1.625rem) / 1.15 var(--kopf);
	}

	@media (width >= 700px) {
		.punkt {
			width: 3.75rem;
			height: 3.75rem;
			font-size: 1.875rem;
		}

		.krone {
			width: 2.625rem;
		}
	}
</style>
