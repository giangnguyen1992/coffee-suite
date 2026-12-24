<script module lang="ts">
	import type { Roestgrad } from '#lib/server/rezeptbuch/index.ts';

	export const ROESTGRADE: Roestgrad[] = ['hell', 'mittel', 'dunkel'];
</script>

<script lang="ts">
	let { roestgrad }: { roestgrad: Roestgrad } = $props();
</script>

<span class="roestgrad">
	{#each ROESTGRADE as stufe, i (stufe)}
		<i class={{ voll: i <= ROESTGRADE.indexOf(roestgrad) }}></i>
	{/each}
	{roestgrad}
</span>

<style>
	.roestgrad {
		display: inline-flex;
		align-items: center;
		gap: 0.25em;
	}

	i {
		width: 0.7em;
		height: 0.95em;
		border: 0.12em solid currentColor;
		border-radius: 50%;
		rotate: 25deg;
	}

	i:last-of-type {
		margin-right: 0.25em;
	}

	.voll {
		background: currentColor;
	}
</style>
