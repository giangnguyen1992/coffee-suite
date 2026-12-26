<script lang="ts">
	import type { Snippet } from 'svelte';
	import { KAUFURTEILE, STUFEN } from '#lib/geschmackssaetze.ts';
	import type { Kaufurteil } from '#lib/server/geschmack/index.ts';

	type Props = {
		alsTreppe: boolean;
		ueber: Kaufurteil | undefined;
		antippen: (kaufurteil: Kaufurteil) => void;
		children: Snippet;
	};

	let { alsTreppe, ueber, antippen, children }: Props = $props();

	const ZEICHEN: Record<Kaufurteil, string> = {
		'nicht-nochmal': '✕',
		'gern-mal': '●',
		'immer-wieder': '●●●'
	};
</script>

<div class={['kaufurteile', { treppe: alsTreppe }]} role="group" aria-label="Kaufurteil">
	{#each STUFEN as stufe, stelle (stufe)}
		<button
			class={['stufe', stufe, { ueber: ueber === stufe }]}
			type="button"
			data-ziel={stufe}
			style:--nummer={stelle + 1}
			onclick={() => antippen(stufe)}
		>
			<span class="block">
				<b>{KAUFURTEILE[stufe]}</b>
				<span aria-hidden="true">{ZEICHEN[stufe]}</span>
			</span>
		</button>
	{/each}
	{@render children()}
</div>

<style>
	.kaufurteile {
		display: grid;
		grid-template: minmax(0, 1fr) / repeat(3, minmax(0, 1fr));
		gap: 0.5rem;
		min-height: 0;

		& :is(.stufe, :global(.zeugnisfigur)) {
			grid-area: 1 / var(--nummer);
		}

		& :global(.zeugnisfigur) {
			align-self: end;
			justify-self: center;
			margin-bottom: 0.375rem;
		}
	}

	.stufe {
		display: grid;
		align-items: end;
		padding: 0;
		border: 0;
		border-radius: clamp(1.125rem, 0.9rem + 0.9vw, 1.875rem);
		background: none;
		color: var(--auf-g);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.block {
		display: grid;
		align-content: start;
		gap: 0.375rem;
		box-sizing: border-box;
		height: 100%;
		padding: clamp(0.625rem, 0.4rem + 0.9vw, 1.125rem) 0.375rem;
		border-radius: inherit;
		background: var(--farbe);
		font-size: clamp(0.75rem, 0.6rem + 0.6vw, 1.125rem);
		line-height: 1;
	}

	b {
		font: 700 clamp(1rem, 0.75rem + 1.1vw, 2rem) / 1 var(--kopf);
	}

	.nicht-nochmal {
		--farbe: color-mix(in oklab, var(--g3), var(--auf-g) 16%);
	}

	.gern-mal {
		--farbe: var(--g2);
	}

	.immer-wieder {
		--farbe: var(--haupt);
	}

	.ueber .block {
		outline: 0.3125rem solid var(--tinte);
		outline-offset: -0.3125rem;
	}

	.treppe {
		gap: 0;
		container-type: size;

		& :is(.stufe, :global(.zeugnisfigur)) {
			--stockwerk: calc((100cqh - var(--figurhoehe) - 1rem) * (var(--nummer) * 0.3 + 0.1));
		}

		& :global(.zeugnisfigur) {
			margin-bottom: calc(var(--stockwerk) - 0.25rem);
		}

		& .stufe {
			border-radius: clamp(1.125rem, 0.9rem + 0.9vw, 1.875rem)
				clamp(1.125rem, 0.9rem + 0.9vw, 1.875rem) 0 0;
		}

		& .block {
			height: var(--stockwerk);
			padding-top: clamp(0.875rem, 0.6rem + 1vw, 1.375rem);
		}
	}

	@media (width >= 1000px) {
		.kaufurteile:not(.treppe) {
			grid-template: repeat(3, minmax(0, 1fr)) / minmax(0, 1fr);
			gap: 1rem;

			& :is(.stufe, :global(.zeugnisfigur)) {
				grid-area: calc(4 - var(--nummer)) / 1;
			}

			& :global(.zeugnisfigur) {
				justify-self: end;
				margin-right: calc(var(--figurhoehe) * 0.55 + 0.75rem);
			}

			& .block {
				padding-inline: 1.25rem;
				text-align: left;
			}
		}
	}
</style>
