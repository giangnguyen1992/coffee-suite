<script lang="ts">
	let { huepft = false }: { huepft?: boolean } = $props();
</script>

<svg class={{ huepft }} viewBox="-54 -44 108 66" aria-hidden="true">
	<path d="M-42 16L-48 -28L-22 -8L0 -36L22 -8L48 -28L42 16Z" />
</svg>

<style>
	svg {
		display: block;
		overflow: visible;
	}

	path {
		fill: #ffd53d;
		stroke: #1c1340;
		stroke-width: 6;
		stroke-linejoin: round;
	}

	@media (prefers-reduced-motion: no-preference) {
		.huepft {
			animation: huepfen 0.7s 0.35s 3 cubic-bezier(0.3, 0.6, 0.4, 1);
		}
	}

	@keyframes huepfen {
		0%,
		100% {
			transform: none;
		}
		12% {
			transform: translateY(12%);
		}
		50% {
			transform: translateY(-52%);
		}
		88% {
			transform: translateY(9%);
		}
	}
</style>
