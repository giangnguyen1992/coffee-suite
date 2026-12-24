<script lang="ts">
	import '@fontsource-variable/fredoka';
	import '@fontsource-variable/figtree';
	import '#lib/stil/farben.css';
	import '#lib/stil/grund.css';
	import { navigating, page, updated } from '$app/state';
	import Ladeanzeige from '#lib/bausteine/Ladeanzeige.svelte';
	import NeueVersion from '#lib/bausteine/NeueVersion.svelte';
	import { browserfehlerSchicken } from '#lib/browserfehler.ts';
	import { echteQuelle } from '#lib/waage/quelle.ts';
	import { waageErzeugen, waageSetzen } from '#lib/waage/waage.svelte.ts';

	let { children } = $props();

	const waage = waageErzeugen();
	waageSetzen(waage);
	const istGesperrt = $derived(page.route.id === '/passwort');

	$effect(waageAnschliessen);

	function waageAnschliessen() {
		if (istGesperrt) return;
		waage.anschliessen(echteQuelle());
		return waage.trennen;
	}
</script>

<svelte:window
	onerror={(ereignis) => {
		if (ereignis instanceof ErrorEvent) {
			browserfehlerSchicken(ereignis.error ?? ereignis.message);
		}
	}}
	onunhandledrejection={({ reason }) => browserfehlerSchicken(reason)}
	onfocus={waage.zurueckImFenster}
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
