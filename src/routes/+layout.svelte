<script lang="ts">
	import '@fontsource-variable/fredoka';
	import '@fontsource-variable/figtree';
	import '#lib/stil/farben.css';
	import '#lib/stil/grund.css';
	import { untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { navigating, page, updated } from '$app/state';
	import Ladeanzeige from '#lib/bausteine/Ladeanzeige.svelte';
	import NeueVersion from '#lib/bausteine/NeueVersion.svelte';
	import Shotbildschirm from '#lib/bausteine/Shotbildschirm.svelte';
	import { browserfehlerSchicken } from '#lib/browserfehler.ts';
	import { laufenderShotErzeugen, laufenderShotSetzen } from '#lib/shot/laufenderShot.svelte.ts';
	import { echteQuelle } from '#lib/waage/quelle.ts';
	import { waageErzeugen, waageSetzen } from '#lib/waage/waage.svelte.ts';

	let { children } = $props();

	const waage = waageErzeugen();
	waageSetzen(waage);
	const shot = laufenderShotErzeugen(zumStart);
	laufenderShotSetzen(shot);
	const istGesperrt = $derived(page.route.id === '/passwort');

	$effect(waageAnschliessen);
	$effect(shotVerfolgen);

	function waageAnschliessen() {
		if (istGesperrt) return;
		waage.anschliessen(echteQuelle());
		return waage.trennen;
	}

	function shotVerfolgen() {
		const { kurve } = waage.zustand;
		untrack(() => shot.kurveLesen(kurve));
	}

	async function zumStart() {
		if (page.route.id === '/' && page.url.search) await goto('/');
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
	onpointerdown={shot.meldungGesehen}
	onkeydown={shot.meldungGesehen}
/>
<svelte:document onvisibilitychange={shot.fristPruefen} />

<main class={{ 'mit-platz': page.error && updated.current }}>{@render children()}</main>

<NeueVersion wartet={shot.beschaeftigt} />
<Shotbildschirm />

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
