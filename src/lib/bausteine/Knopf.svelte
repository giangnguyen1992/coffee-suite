<script lang="ts">
	import type { Snippet } from 'svelte';

	type Ziel =
		| { href: string }
		| { type: 'submit'; name?: string; value?: string | number; gesperrt?: boolean }
		| { onclick: () => void; gesperrt?: boolean; gedrueckt?: boolean; aufgeklappt?: boolean };

	let {
		children,
		leise = false,
		sanft = false,
		klein = false,
		...ziel
	}: { children: Snippet; leise?: boolean; sanft?: boolean; klein?: boolean } & Ziel = $props();
</script>

{#if 'href' in ziel}
	<a class={['knopf', { leise, sanft, klein }]} href={ziel.href}>{@render bild()}</a>
{:else if 'type' in ziel}
	<button
		class={['knopf', { leise, sanft, klein }]}
		type="submit"
		name={ziel.name}
		value={ziel.value}
		aria-disabled={ziel.gesperrt}
	>
		{@render bild()}
	</button>
{:else}
	<button
		class={['knopf', { leise, sanft, klein }]}
		type="button"
		aria-disabled={ziel.gesperrt}
		aria-pressed={ziel.gedrueckt}
		aria-expanded={ziel.aufgeklappt}
		onclick={() => {
			if (!ziel.gesperrt) ziel.onclick();
		}}
	>
		{@render bild()}
	</button>
{/if}

{#snippet bild()}
	<span class="bild">{@render children()}</span>
{/snippet}

<style>
	.knopf {
		--biss: 0.62;
		display: inline-block;
		min-height: 3.5rem;
		padding: 0;
		border: 0;
		border-radius: 3rem;
		background: none;
		color: var(--auf-haupt);
		font: 800 var(--groesse-knopf) / 1.1 var(--text);
		text-decoration: none;
		white-space: nowrap;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.knopf[aria-disabled='true'] {
		opacity: 0.5;
		cursor: default;
	}

	.bild {
		position: relative;
		isolation: isolate;
		display: grid;
		place-items: center;
		min-height: inherit;
		padding: 0 clamp(1.875rem, 1.33rem + 2.25vw, 3.125rem);
		pointer-events: none;
	}

	.bild::before,
	.bild::after {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		border-radius: 3rem;
		background: var(--haupt);
		mask:
			radial-gradient(
				circle at calc(100% - 0.75rem) 0.5rem,
				#0000 calc(var(--biss) * 1.375rem),
				#000 calc(var(--biss) * 1.375rem + 0.5px)
			),
			radial-gradient(
				circle at calc(100% - 2.75rem) -0.375rem,
				#0000 calc(var(--biss) * 1.375rem),
				#000 calc(var(--biss) * 1.375rem + 0.5px)
			),
			radial-gradient(
				circle at calc(100% + 0.25rem) 2.5rem,
				#0000 calc(var(--biss) * 1.3125rem),
				#000 calc(var(--biss) * 1.3125rem + 0.5px)
			);
		mask-composite: intersect;
	}

	.bild::after {
		z-index: -2;
		background: color-mix(in oklab, var(--haupt), var(--tief) 34%);
		transform: translateY(0.5rem);
	}

	.sanft {
		--haupt: var(--neben);
		color: var(--tinte);
		font-size: calc(var(--groesse-knopf) * 0.875);

		&[aria-pressed='true'] {
			--haupt: var(--tafel);
			color: var(--auf-tafel);
		}

		& .bild::before,
		& .bild::after {
			mask: none;
		}
	}

	.leise {
		color: inherit;
		font-size: calc(var(--groesse-knopf) * 0.875);
	}

	.leise:focus-visible {
		outline-color: currentColor;
	}

	.leise .bild::before {
		border: 0.21875rem solid currentColor;
		background: none;
		mask: none;
		opacity: 0.5;
	}

	.leise .bild::after {
		display: none;
	}

	.knopf:active:not([aria-disabled='true']) {
		--biss: 1;
	}

	.knopf:active:not([aria-disabled='true']) .bild {
		transform: translateY(0.375rem);
	}

	.knopf:active:not([aria-disabled='true']) .bild::after {
		transform: translateY(0.125rem);
	}

	@media (prefers-reduced-motion: no-preference) {
		.bild,
		.bild::after {
			transition: transform 0.1s;
		}
	}

	@media (width >= 700px) {
		.knopf {
			min-height: 6rem;
		}

		.leise,
		.sanft {
			min-height: 5rem;
		}
	}

	.knopf.klein {
		--groesse-knopf: 1.25rem;
		min-height: 3rem;
	}

	.klein .bild {
		padding: 0 1.125rem;
	}
</style>
