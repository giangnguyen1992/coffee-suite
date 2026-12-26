<script lang="ts">
	import { untrack, type Snippet } from 'svelte';
	import type { Figur } from '#lib/figuren.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { KEINE_ANTWORT, type Thekenstand } from '#lib/getraenkweg.svelte.ts';
	import { nachfrage } from '#lib/nachfrage.remote.ts';
	import { antwortwegErzeugen } from '#lib/nachfrageweg.svelte.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import { verbindung } from '#lib/verbindung.svelte.ts';
	import Duell from './Duell.svelte';
	import Ergebnis from './Ergebnis.svelte';
	import Shothinweis from './Shothinweis.svelte';

	type Props = {
		kuerzel: string;
		shotId: string;
		istBeimKaffee: boolean;
		figur: Figur;
		theke: Thekenstand;
		bildschirmWechseln: (wechseln: () => void) => void;
		start: Snippet;
	};

	let { kuerzel, shotId, istBeimKaffee, figur, theke, bildschirmWechseln, start }: Props = $props();

	const BLEIBT_OHNE_TIPP = 60 * 1000;

	let letzterTipp = $state(performance.now());

	const anfrage = untrack(() => nachfrage({ kuerzel, shotId }));
	const angefragtUm = anfrage.ready ? undefined : performance.now();
	const erste = await verbindung.beobachten(Promise.resolve(anfrage));
	const frisch = frischHalten(anfrage, erste);
	const weg = untrack(() =>
		antwortwegErzeugen({ kuerzel, shotId, istBeimKaffee, frisch, theke, bildschirmWechseln })
	);
	const offene = $derived(weg.offene);

	$effect(ohneTippVerlassen);
	beiRueckkehr(() => void frisch.auffrischen(), angefragtUm);

	function ohneTippVerlassen() {
		if (weg.ansicht !== 'ergebnis' && weg.ansicht !== 'hinweis') return;
		const wecker = setTimeout(
			() => void weg.verlassen(),
			letzterTipp + BLEIBT_OHNE_TIPP - performance.now()
		);
		return () => clearTimeout(wecker);
	}

	function tippMerken() {
		letzterTipp = performance.now();
	}
</script>

<svelte:document onpointerdown={tippMerken} onkeydown={tippMerken} />

{#if !offene}
	{@render start()}
{:else if weg.ansicht === 'duell' && offene.art === 'duell'}
	<Duell
		nachfrage={offene}
		{figur}
		gewaehlt={weg.gewaehlt}
		ansage={weg.istGescheitert ? KEINE_ANTWORT : 'Tipp auf die bessere Tasse'}
		waehlen={weg.waehlen}
	/>
{:else if offene.art === 'hinweis'}
	<Shothinweis nachfrage={offene} {figur} {weg} />
{:else}
	<Ergebnis nachfrage={offene} {figur} {weg} />
{/if}
