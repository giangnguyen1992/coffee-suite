<script lang="ts">
	let { zahl, sprung }: { zahl: number; sprung: number | undefined } = $props();
</script>

<span class="zaehler">
	<span class={{ neue: sprung }}>{zahl}</span>
	{#if sprung}<span class="alte" aria-hidden="true">{zahl - sprung}</span>{/if}
</span>

<style>
	.zaehler {
		position: relative;
		display: inline-block;
		font-variant-numeric: tabular-nums;

		& span {
			display: inline-block;
		}
	}

	.alte {
		position: absolute;
		left: 0;
		opacity: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		.neue {
			animation: hereinspringen 0.46s var(--zaehler-ab, 1.15s) ease-out backwards;
		}

		.alte {
			animation: hinausspringen 0.2s var(--zaehler-ab, 1.15s) ease-in backwards;
		}
	}

	@keyframes hereinspringen {
		from {
			transform: translateY(90%);
			opacity: 0;
		}
		60% {
			transform: translateY(-14%) scale(1.25);
			opacity: 1;
		}
	}

	@keyframes hinausspringen {
		from {
			opacity: 1;
		}
		to {
			transform: translateY(-90%);
			opacity: 0;
		}
	}
</style>
