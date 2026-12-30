<script lang="ts">
	import { KAUFURTEILSFARBEN } from '#lib/einfaerbung.ts';
	import type { RebuyVerdict } from '#lib/server/taste/index.ts';

	let {
		kaufurteil,
		farbe = KAUFURTEILSFARBEN[kaufurteil]
	}: { kaufurteil: RebuyVerdict; farbe?: string | null } = $props();
</script>

<svg
	class={[kaufurteil, { gelb: farbe === KAUFURTEILSFARBEN['immer-wieder'] }]}
	viewBox="0 0 40 52"
	aria-hidden="true"
	style:--farbe={farbe ?? 'none'}
>
	{#if kaufurteil === 'nicht-nochmal'}
		<path
			class="form"
			d="M20 18.93L27.46 11.46A5 5 0 0 1 34.54 18.54L27.07 26L34.54 33.46A5 5 0 0 1 27.46 40.54L20 33.07L12.54 40.54A5 5 0 0 1 5.46 33.46L12.93 26L5.46 18.54A5 5 0 0 1 12.54 11.46Z"
		/>
	{:else}
		<ellipse class="form" cx="20" cy="26" rx="17" ry="23" />
		<path d="M22 5C12 16 28 30 18 47" />
	{/if}
</svg>

<style>
	svg {
		display: block;
		width: 100%;
		rotate: 24deg;
		fill: none;
		stroke: var(--auf-tafel);
		stroke-width: 4;
		stroke-linecap: round;
	}

	.form {
		fill: var(--farbe);
	}

	.gelb {
		stroke: light-dark(#1c2796, #1c1340);
	}

	.gern-mal {
		scale: 0.8;
	}

	.nicht-nochmal {
		rotate: none;
		scale: 0.76;
		stroke-width: 3.5;
	}
</style>
