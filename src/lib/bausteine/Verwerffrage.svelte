<script lang="ts">
	import { relativerTag, uhrzeit } from '#lib/datum.ts';
	import { GETRAENKE } from '#lib/getraenke.ts';
	import { ABLEHNUNGSSAETZE } from '#lib/shot/nichtgrund.ts';
	import type { AbgelehnterShot } from '#lib/shot/wartende.svelte.ts';
	import { wertetext } from '#lib/shot/wertetext.ts';
	import Knopf from './Knopf.svelte';
	import Rueckfrage from './Rueckfrage.svelte';

	const DOPPELTIPP_MS = 500;

	type Props = { shot: AbgelehnterShot; verwerfen: () => void; onclose: () => void };

	let { shot, verwerfen, onclose }: Props = $props();

	let fragtNach = $state(false);
	let istGesperrt = $state(true);

	const gezogenAm = $derived(new Date(shot.tropfenUm));

	$effect(doppeltippAbwarten);

	function doppeltippAbwarten() {
		if (!fragtNach) return;
		const wecker = setTimeout(() => {
			istGesperrt = false;
		}, DOPPELTIPP_MS);
		return () => clearTimeout(wecker);
	}
</script>

<Rueckfrage
	titel={fragtNach ? 'Wirklich verwerfen?' : 'Dieser Shot lässt sich nicht speichern'}
	abbrechen="Zurück"
	{onclose}
	antworten={fragtNach ? bestaetigen : fragen}
>
	{#if fragtNach}
		<p>Der Shot ist dann weg.</p>
	{:else}
		<p>
			{GETRAENKE[shot.getraenk]}, {relativerTag(gezogenAm, new Date())}, {uhrzeit(gezogenAm)}
		</p>
		<p>{wertetext(shot)}</p>
		<p class="grund">{ABLEHNUNGSSAETZE[shot.abgelehnt]}</p>
	{/if}
</Rueckfrage>

{#snippet fragen()}
	<Knopf
		onclick={() => {
			fragtNach = true;
		}}
	>
		Verwerfen
	</Knopf>
{/snippet}

{#snippet bestaetigen()}
	<Knopf gesperrt={istGesperrt} onclick={verwerfen}>Ja, verwerfen</Knopf>
{/snippet}

<style>
	.grund {
		margin-top: 0.75rem;
	}
</style>
