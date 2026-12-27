<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = { titel: string; werte?: string; text?: string | null; knoepfe: Snippet };

	let { titel, werte, text, knoepfe }: Props = $props();
</script>

<div class="vorschlag">
	<div class="karte">
		<h2>{titel}</h2>
		{#if werte}<p class="werte">{werte}</p>{/if}
		{#if text}<p>{text}</p>{/if}
	</div>
	<div class="knoepfe">{@render knoepfe()}</div>
</div>

<style>
	.vorschlag {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 0.75rem;
		overflow-wrap: anywhere;
	}

	.karte {
		padding: 1rem 1.5rem;
		border-radius: 1.75rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		text-wrap: balance;
	}

	h2 {
		margin: 0 0 0.25rem;
		font: 700 clamp(1.5rem, 1.2rem + 1.2vw, 2.25rem) / 1.1 var(--kopf);
	}

	.werte {
		margin-bottom: 0.25rem;
		font-weight: 800;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		padding-bottom: 0.5rem;
	}

	@media (width >= 700px) {
		.vorschlag {
			justify-items: start;
		}

		.knoepfe {
			justify-content: start;
		}
	}
</style>
