<script lang="ts">
	let { onclick }: { onclick: () => void } = $props();
</script>

<button type="button" aria-label="Schließen" {onclick}>
	<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
</button>

<style>
	button {
		flex: none;
		width: 3rem;
		height: 3rem;
		margin: -0.375rem -0.5rem 0 auto;
		padding: 0.75rem;
		border: 0;
		border-radius: 50%;
		background: none;
		color: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		&:focus-visible {
			outline-color: currentColor;
			outline-offset: -0.3125rem;
		}
	}

	svg {
		display: block;
		fill: none;
		stroke: currentColor;
		stroke-width: 3.2;
		stroke-linecap: round;
	}
</style>
