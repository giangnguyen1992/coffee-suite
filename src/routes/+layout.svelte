<script lang="ts">
	import '@fontsource-variable/fredoka';
	import '@fontsource-variable/figtree';
	import '#lib/stil/farben.css';
	import '#lib/stil/grund.css';
	import { navigating, page, updated } from '$app/state';
	import Ladeanzeige from '#lib/bausteine/Ladeanzeige.svelte';
	import NeueVersion from '#lib/bausteine/NeueVersion.svelte';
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

<main class={{ 'mit-platz': page.error && updated.current }}>{@render children()}</main>

<NeueVersion />

{#if navigating.to}
	<Ladeanzeige />
{/if}

<style>
	main {
		display: grid;
		min-height: 100dvh;
	}

	.mit-platz {
		padding-bottom: 10rem;
	}
</style>
