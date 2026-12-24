<script lang="ts">
	import '@fontsource-variable/fredoka';
	import '@fontsource-variable/figtree';
	import '#lib/stil/farben.css';
	import '#lib/stil/grund.css';
	import { navigating } from '$app/state';
	import Ladeanzeige from '#lib/bausteine/Ladeanzeige.svelte';
	import { browserfehlerSchicken } from '#lib/browserfehler.ts';

	let { children } = $props();
</script>

<svelte:window
	onerror={(ereignis) => {
		if (ereignis instanceof ErrorEvent) {
			browserfehlerSchicken(ereignis.error ?? ereignis.message);
		}
	}}
	onunhandledrejection={({ reason }) => browserfehlerSchicken(reason)}
/>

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
