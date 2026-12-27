<script lang="ts">
	import { relativerTag, uhrzeit } from '#lib/datum.ts';
	import type { Figur } from '#lib/figuren.ts';
	import { GETRAENKE } from '#lib/getraenke.ts';
	import type { Antwortweg } from '#lib/nachfrageweg.svelte.ts';
	import type { Nachfrage } from '#lib/server/nachfrage.ts';
	import { eckdaten } from '#lib/shot/wertetext.ts';
	import { auffaelligsatz } from '#lib/tippsaetze.ts';
	import Buehne from './Buehne.svelte';
	import FigurBild from './Figur.svelte';
	import Knopf from './Knopf.svelte';
	import Zurueck from './Zurueck.svelte';

	type Props = {
		nachfrage: Extract<Nachfrage, { art: 'hinweis' }>;
		figur: Figur;
		weg: Antwortweg;
	};

	let { nachfrage, figur, weg }: Props = $props();

	const hinweis = $derived(nachfrage.hinweis);
	const istVerunglueckt = $derived(hinweis.art === 'verunglueckt');
	const titel = $derived(
		hinweis.art === 'verunglueckt' ? 'Der ging schief' : auffaelligsatz(hinweis.richtung)
	);
	const wann = $derived.by(() => {
		const { getraenk, neuer, jetzt } = nachfrage;
		const tag = relativerTag(neuer.zeitpunkt, jetzt);
		return `${GETRAENKE[getraenk]}, ${tag}, ${uhrzeit(neuer.zeitpunkt)}`;
	});
	const ansage = $derived.by(() => {
		if (weg.schritt.status === 'ruht' && weg.schritt.meldung) return weg.schritt.meldung;
		const zaehltNicht = istVerunglueckt ? 'Er zählt nicht.' : 'Zählt nicht fürs Duell.';
		return nachfrage.kommtNochmal ? `${zaehltNicht} Nächstes Mal dasselbe Rezept.` : zaehltNicht;
	});
	const gesperrt = $derived(weg.schritt.status === 'laeuft');
</script>

<Buehne schmal>
	{#snippet grund()}
		<div class="hinweis">
			<header><Zurueck href="/" ersetzt>Start</Zurueck></header>
			<div class="held">
				<FigurBild
					{figur}
					stimmung={istVerunglueckt ? 'pech' : 'wartet'}
					gleit={nachfrage.kuerzel}
				/>
			</div>
			<div class="text">
				<h1 tabindex="-1">{titel}</h1>
				<p>{wann}</p>
				{#if !istVerunglueckt}
					<p>{eckdaten(nachfrage.neuer, nachfrage.neuer.werte.temperatur)}</p>
				{/if}
			</div>
			{#if hinweis.art === 'verunglueckt'}
				<Knopf {gesperrt} onclick={() => void weg.nochmal()}>Nochmal</Knopf>
			{:else if hinweis.kannDochZaehlen}
				<Knopf sanft {gesperrt} onclick={() => void weg.zaehltDoch()}>Zählt doch</Knopf>
			{/if}
		</div>
	{/snippet}
	{#snippet band()}
		<div class="band">
			<p role="status">{ansage}</p>
			{#if istVerunglueckt}
				<Knopf leise klein {gesperrt} onclick={() => void weg.dochNichtVerunglueckt()}>
					Doch nicht verunglückt
				</Knopf>
			{/if}
		</div>
	{/snippet}
</Buehne>

<style>
	.hinweis {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto 1fr auto auto;
		justify-items: center;
		place-self: stretch;
		gap: 1.25rem;
		padding-bottom: 1rem;
	}

	header {
		justify-self: start;
	}

	.held {
		align-self: end;

		& > :global(.figur) {
			height: clamp(8rem, min(56vw, 34dvh), 20rem);
		}
	}

	.text {
		text-align: center;
		text-wrap: balance;
	}

	h1 {
		margin-bottom: 0.5rem;
	}

	.band {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		padding-top: clamp(2.25rem, 1.5rem + 1.6vw, 3rem);
	}
</style>
