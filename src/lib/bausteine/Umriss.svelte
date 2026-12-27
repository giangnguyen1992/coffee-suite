<script module lang="ts">
	const RUNDE_INSEL =
		'M24 66C20 42 40 24 64 26C90 28 104 46 98 68C93 90 76 98 56 96C38 94 27 84 24 66Z';
</script>

<script lang="ts">
	type Props = { umriss: string | null; art: 'sticker' | 'leer'; offen?: boolean };

	let { umriss, art, offen = false }: Props = $props();
</script>

<svg class={[art, { offen }]} viewBox="0 0 120 120" aria-hidden="true">
	<path d={umriss ?? RUNDE_INSEL} />
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		overflow: visible;
	}

	path {
		stroke-linejoin: round;
	}

	.sticker {
		filter: drop-shadow(0 0.25rem 0 #0003);

		& path {
			fill: var(--sticker, var(--haupt));
			stroke: #fff;
			stroke-width: var(--stickerrand, 10);
			paint-order: stroke;
		}
	}

	.sticker.offen path {
		fill: #ff7a5c;
	}

	.leer path {
		fill: color-mix(in oklab, var(--auf-tafel), transparent 94%);
		stroke: color-mix(in oklab, var(--auf-tafel), var(--tafel) 40%);
		stroke-width: 2.4;
		stroke-dasharray: 0.1 5.6;
		stroke-linecap: round;
	}
</style>
