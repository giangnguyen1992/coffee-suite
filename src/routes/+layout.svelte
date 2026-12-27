<script lang="ts">
	import '@fontsource-variable/fredoka';
	import '@fontsource-variable/figtree';
	import '#lib/stil/farben.css';
	import '#lib/stil/grund.css';
	import { untrack } from 'svelte';
	import { navigating, page, updated } from '$app/state';
	import Ladeanzeige from '#lib/bausteine/Ladeanzeige.svelte';
	import Nachtrag from '#lib/bausteine/Nachtrag.svelte';
	import NeueVersion from '#lib/bausteine/NeueVersion.svelte';
	import Shotbildschirm from '#lib/bausteine/Shotbildschirm.svelte';
	import Uebergang from '#lib/bausteine/Uebergang.svelte';
	import { browserfehlerSchicken } from '#lib/browserfehler.ts';
	import { zumHinweis, zumStart } from '#lib/getraenkweg.svelte.ts';
	import { nachfrageweg } from '#lib/nachfrageweg.svelte.ts';
	import { nachtragsweg } from '#lib/nachtragsweg.svelte.ts';
	import { laufenderShotErzeugen, laufenderShotSetzen } from '#lib/shot/laufenderShot.svelte.ts';
	import { nachreichen } from '#lib/shot/nachreichen.svelte.ts';
	import { wartende } from '#lib/shot/wartende.svelte.ts';
	import { verbindung } from '#lib/verbindung.svelte.ts';
	import { echteQuelle } from '#lib/waage/quelle.ts';
	import { waageErzeugen, waageSetzen } from '#lib/waage/waage.svelte.ts';

	const PAUSE = 10_000;
	const BEDIENTASTEN = ['Enter', ' ', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
	const TEXTFELD = 'input:not([type="radio"], [type="range"], [type="checkbox"])';

	let { children } = $props();

	let seite = $state<HTMLElement>();
	let ladeanzeige = $state<Ladeanzeige>();

	const waage = waageErzeugen();
	waageSetzen(waage);
	const shot = laufenderShotErzeugen((verunglueckter) =>
		verunglueckter ? zumHinweis(verunglueckter) : zumStart()
	);
	laufenderShotSetzen(shot);
	const nachtrag = $derived(nachtragsweg.stand);
	const istGesperrt = $derived(page.route.id === '/passwort');
	const istGestoert = $derived(page.status >= 500);

	$effect(waageAnschliessen);
	$effect(shotVerfolgen);
	$effect(verlorenenShotNachtragen);
	$effect(wartendeNachreichen);
	$effect(nachServerSehen);

	function waageAnschliessen() {
		if (istGesperrt) return;
		waage.anschliessen(echteQuelle());
		return waage.trennen;
	}

	function shotVerfolgen() {
		const { kurve, tariertUm } = waage.zustand;
		untrack(() => shot.kurveLesen(kurve, tariertUm));
	}

	function verlorenenShotNachtragen() {
		if (!istGesperrt) void nachtragsweg.nachNeuladen();
	}

	function wartendeNachreichen() {
		if (!istGesperrt && !istGestoert && !verbindung.istWeg) untrack(() => void nachreichen.alle());
	}

	function nachServerSehen() {
		if (!verbindung.istWeg || istGestoert) return;
		const takt = setInterval(() => {
			if (document.visibilityState === 'visible') void verbindung.nachsehen();
		}, PAUSE);
		return () => clearInterval(takt);
	}

	function sichtbarkeitGewechselt() {
		shot.fristPruefen();
		if (document.visibilityState !== 'visible') return;
		if (verbindung.istWeg) void verbindung.nachsehen();
		else if (!istGesperrt) void nachreichen.alle();
	}

	function tastaturMerken(istTastatur: boolean) {
		document.documentElement.classList.toggle('tastatur', istTastatur);
	}

	function tasteMerken({ key, target }: KeyboardEvent) {
		const istTextfeld = target instanceof Element && target.matches(TEXTFELD);
		if (key === 'Tab' || (!istTextfeld && BEDIENTASTEN.includes(key))) tastaturMerken(true);
	}

	function meldungGesehen() {
		shot.meldungGesehen();
		nachtragsweg.meldungGesehen();
		nachfrageweg.meldungGesehen();
		nachreichen.meldungGesehen();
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
	onoffline={verbindung.abgerissen}
	ononline={() => void verbindung.nachsehen()}
	onstorage={() => void wartende.neuLesen()}
	onpointerdowncapture={() => tastaturMerken(false)}
	onkeydowncapture={tasteMerken}
	onclick={meldungGesehen}
	onkeydown={meldungGesehen}
/>
<svelte:document onvisibilitychange={sichtbarkeitGewechselt} />

<main
	class={{ 'mit-platz': page.error && updated.current }}
	{@attach (element: HTMLElement) => {
		seite = element;
	}}
>
	{@render children()}
</main>
<Uebergang {seite} istVerdeckt={() => ladeanzeige?.istZuSehen() ?? false} />

<NeueVersion wartet={shot.beschaeftigt} />
<Shotbildschirm />
{#if nachtrag.status !== 'zu'}
	{#key nachtrag.eingabe}<Nachtrag stand={nachtrag} />{/key}
{/if}

{#if navigating.to}
	<Ladeanzeige bind:this={ladeanzeige} />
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
