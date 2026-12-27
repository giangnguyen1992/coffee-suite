<script lang="ts">
	import type { Snippet } from 'svelte';
	import { on } from 'svelte/events';
	import { uebergang } from '#lib/uebergang.svelte.ts';
	import Bohnzo from './Bohnzo.svelte';

	type Props = { children: Snippet; onlandung: () => void; onabbruch: () => void };

	let { children, onlandung, onabbruch }: Props = $props();

	let fliegt = $state(true);
	let istAbgeflogen = $state(false);

	const wartet = $derived(uebergang.laeuft && !istAbgeflogen);

	$effect(abfliegen);

	function abfliegen() {
		if (!uebergang.laeuft) istAbgeflogen = true;
	}

	const landen = () => {
		if (!fliegt) return;
		fliegt = false;
		onlandung();
	};

	function aufLandungWarten(flug: HTMLElement) {
		const [ankunft] = flug.getAnimations();
		if (ankunft) ankunft.finished.then(landen, landen);
		else landen();
	}

	function abbrechenBeimTipp(platz: HTMLElement) {
		return on(platz, 'click', () => {
			if (!fliegt) return;
			landen();
			onabbruch();
		});
	}
</script>

<div class={['platz', { fliegt, wartet }]} {@attach abbrechenBeimTipp}>
	<div class="flug" {@attach aufLandungWarten}>
		<div class="wende">
			<div class="karte">{@render children()}</div>
			{#if fliegt}
				<div class="huelle"><span><Bohnzo art="zu" /></span></div>
			{/if}
		</div>
	</div>
</div>

<style>
	.fliegt {
		position: relative;
		z-index: 1;
		cursor: pointer;
	}

	.fliegt .flug {
		pointer-events: none;
	}

	.wende {
		position: relative;
	}

	.huelle {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		border-radius: 1.875rem;
		background: var(--haupt);

		& span {
			width: 78%;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.fliegt {
			& .flug {
				perspective: 75rem;
				animation: werfen 1.45s linear;
			}

			& .wende {
				transform-style: preserve-3d;
				animation: aufdecken 1.45s linear;
			}

			& .karte,
			& .huelle {
				backface-visibility: hidden;
			}

			& .huelle {
				transform: rotateY(180deg);
			}
		}
	}

	.fliegt.wartet {
		& .flug {
			opacity: 0;
		}

		& :is(.flug, .wende) {
			animation-play-state: paused;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.fliegt .flug {
			animation: einblenden 0.25s;
		}

		.huelle {
			display: none;
		}
	}

	@keyframes werfen {
		0% {
			transform: translate(48.75rem, -28.75rem) rotate(250deg) scale(1.5);
			animation-timing-function: cubic-bezier(0.2, 0.7, 0.3, 1);
		}
		46% {
			transform: translate(-1rem, 0) rotate(-9deg) scale(1);
			animation-timing-function: ease-out;
		}
		60% {
			transform: translate(0, 0) rotate(-6deg) scale(1);
		}
		80% {
			transform: translate(0, -1.5rem) rotate(-2deg) scale(1.07);
		}
		100% {
			transform: none;
		}
	}

	@keyframes aufdecken {
		0% {
			transform: rotateY(180deg);
		}
		60% {
			transform: rotateY(180deg);
			animation-timing-function: cubic-bezier(0.5, 0, 0.3, 1.15);
		}
		97%,
		100% {
			transform: rotateY(0);
		}
	}

	@keyframes einblenden {
		from {
			opacity: 0;
		}
	}
</style>
