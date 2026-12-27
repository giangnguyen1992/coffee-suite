<script lang="ts">
	let { unten = false }: { unten?: boolean } = $props();
</script>

<svg class={{ unten }} viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 5l7 7-7 7" /></svg>

<style>
	svg {
		flex: none;
		width: 1.125rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 3.2;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.unten {
		rotate: 90deg;
	}
</style>
