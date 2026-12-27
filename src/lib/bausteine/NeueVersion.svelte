<script lang="ts">
	import { updated } from '$app/state';
	import Knopf from './Knopf.svelte';

	let { wartet }: { wartet: boolean } = $props();

	const istDa = $derived(updated.current && !wartet);
</script>

<div class="platz">
	<div class={{ meldung: istDa }}>
		<div role="status">
			{#if istDa}<p>Neue Version</p>{/if}
		</div>
		{#if istDa}
			<Knopf sanft klein onclick={() => location.reload()}>Neu laden</Knopf>
		{/if}
	</div>
</div>

<style>
	.platz {
		position: sticky;
		bottom: 0.5rem;
		z-index: 1;
		display: flex;
		align-items: end;
		justify-content: center;
		height: 0;
		pointer-events: none;
	}

	.meldung {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0 clamp(1rem, 0.5rem + 2vw, 2rem);
		max-width: calc(100vw - 1.5rem);
		padding: 0.625rem 0.75rem 0.875rem 1.5rem;
		box-shadow: 0 0.5rem color-mix(in srgb, var(--tief), transparent 80%);
		border-radius: 3rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		font: 700 var(--groesse-text) / 1.1 var(--kopf);
		pointer-events: auto;
	}

	.meldung :global(:focus-visible) {
		outline-color: var(--auf-tafel);
	}

	@media (prefers-reduced-motion: no-preference) {
		.meldung {
			animation: auftauchen 0.34s cubic-bezier(0.3, 1.6, 0.5, 1);
		}
	}

	@keyframes auftauchen {
		from {
			transform: translateY(2rem) scale(0.8);
			opacity: 0;
		}
	}
</style>
