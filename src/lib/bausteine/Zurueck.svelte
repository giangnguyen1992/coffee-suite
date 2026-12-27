<script lang="ts">
	import type { Snippet } from 'svelte';

	type Ziel = { href: string; ersetzt?: boolean } | { onclick: () => void };

	let { children, ...ziel }: { children: Snippet } & Ziel = $props();
</script>

{#if 'href' in ziel}
	<a
		class="zurueck"
		href={ziel.href}
		data-richtung="zurueck"
		data-sveltekit-replacestate={ziel.ersetzt || undefined}
	>
		{@render inhalt()}
	</a>
{:else}
	<button class="zurueck" type="button" onclick={ziel.onclick}>{@render inhalt()}</button>
{/if}

{#snippet inhalt()}
	<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5L7.5 12l7 7" /></svg>
	{@render children()}
{/snippet}

<style>
	.zurueck {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 3rem;
		padding: 0 0.75rem 0 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 800;
		text-decoration: none;
		cursor: pointer;
		touch-action: manipulation;

		& svg {
			width: 1.25em;
			fill: none;
			stroke: currentColor;
			stroke-width: 2.6;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
	}
</style>
