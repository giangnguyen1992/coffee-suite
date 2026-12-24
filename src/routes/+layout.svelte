<script lang="ts">
	import '@fontsource-variable/fredoka';
	import '@fontsource-variable/figtree';
	import '#lib/stil/farben.css';
	import '#lib/stil/grund.css';
	import { navigating } from '$app/state';
	import Ladeanzeige from '#lib/bausteine/Ladeanzeige.svelte';

	let { children } = $props();
</script>

<main>{@render children()}</main>

{#if navigating.to}
	<Ladeanzeige />
{/if}

<style>
	main {
		display: grid;
		min-height: 100dvh;
	}
</style>
