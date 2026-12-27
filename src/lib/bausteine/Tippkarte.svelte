<script lang="ts">
	import { BEUGUNG } from '#lib/getraenke.ts';
	import type { Antwortweg } from '#lib/nachfrageweg.svelte.ts';
	import type { Karte, Reglernachfrage } from '#lib/server/nachfrage.ts';
	import { nochmalworte } from '#lib/mutigsaetze.ts';
	import { mengensatz, naechstessatz, stehtworte, tippworte } from '#lib/tippsaetze.ts';
	import Knopf from './Knopf.svelte';

	let { nachfrage, weg }: { nachfrage: Reglernachfrage; weg: Antwortweg } = $props();

	const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

	const karte = $derived(nachfrage.karte);
	const zielfrage = $derived(weg.zielfrage);
	const gesperrt = $derived(weg.schritt.status === 'laeuft');
	const meldung = $derived(weg.schritt.status === 'ruht' ? weg.schritt.meldung : undefined);
	const inhalt = $derived.by((): { titel: string; text?: string | null } => {
		if (!zielfrage) return inhaltVon(karte);
		const { menge, ziel } = zielfrage;
		const mengen = `${zahlen.format(menge)} g statt ${zahlen.format(ziel)} g`;
		return { titel: `${mengen}: Soll das dein neues Ziel werden?` };
	});

	function inhaltVon(eine: Karte): { titel: string; text?: string | null } {
		switch (eine.art) {
			case 'tipp':
				return tippworte(eine.tipp, nachfrage.beste, nachfrage.getraenk);
			case 'steht':
				return stehtworte(eine.grund);
			case 'regler-fehlen':
				return {
					titel: 'Noch kein Tipp',
					text: eine.istDieser
						? `Sag mir unten, wie ${BEUGUNG[nachfrage.getraenk].es} war.`
						: 'Vom Besten weiß ich nicht, wie er war. Nach dem nächsten frag ich dich.'
				};
			case 'nochmal':
				return nochmalworte(eine);
			case 'menge':
				return { titel: mengensatz(eine) };
			case 'als-naechstes':
				return eine.grund === 'nochmal'
					? { titel: naechstessatz(eine.grund) }
					: { titel: 'Trink erst noch mal deinen Besten', text: naechstessatz(eine.grund) };
			case 'gemerkt':
				return { titel: 'Hab ich mir gemerkt' };
			default:
				return eine satisfies never;
		}
	}
</script>

<div class="meldung" role="status">
	{#if meldung}<p>{meldung}</p>{/if}
</div>
<div class="karte" aria-live="polite">
	<b>{inhalt.titel}</b>
	{#if inhalt.text}<p>{inhalt.text}</p>{/if}
</div>
<div class="knoepfe">
	{#if zielfrage}
		<Knopf {gesperrt} onclick={() => void weg.zielUebernehmen(zielfrage.menge)}>
			Ja, {zahlen.format(zielfrage.menge)} g
		</Knopf>
		<Knopf sanft {gesperrt} onclick={() => weg.zielAblehnen(zielfrage.menge)}>Nein</Knopf>
	{:else if karte.art === 'nochmal'}
		<Knopf {gesperrt} onclick={() => void weg.versuchWiederholen(karte.kennung)}>Nochmal</Knopf>
		<Knopf sanft {gesperrt} onclick={() => void weg.fertig()}>So lassen</Knopf>
	{:else if karte.art === 'tipp'}
		{#if weg.istBeimKaffee || karte.istVormerkbar}
			<Knopf {gesperrt} onclick={() => void weg.probieren(karte.tipp.kennung)}>Probieren</Knopf>
		{/if}
		<Knopf sanft {gesperrt} onclick={() => void weg.soLassen(karte.tipp)}>So lassen</Knopf>
	{:else}
		<Knopf {gesperrt} onclick={() => void weg.fertig()}>Fertig</Knopf>
		{#if karte.art === 'steht' && karte.weiter && (weg.istBeimKaffee || karte.weiter.istVormerkbar)}
			{const { kennung } = $derived(karte.weiter)}
			<Knopf leise klein {gesperrt} onclick={() => void weg.probieren(kennung)}>
				Weiter probieren
			</Knopf>
		{/if}
	{/if}
</div>

<style>
	.meldung p {
		width: fit-content;
		margin-top: 0.75rem;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
		font-weight: 800;
	}

	.karte {
		margin-block: 0.875rem 1.125rem;
		padding: clamp(0.875rem, 0.6rem + 1vw, 1.5rem) clamp(1.25rem, 0.8rem + 1.6vw, 2.25rem);
		border-radius: clamp(1.375rem, 1.1rem + 1vw, 2.25rem);
		background: var(--tafel);
		color: var(--auf-tafel);
		overflow-wrap: anywhere;
		text-wrap: balance;
	}

	b {
		font: 700 clamp(1.5rem, 1.15rem + 1.5vw, 2.5rem) / 1.1 var(--kopf);
	}

	p {
		margin-top: 0.375rem;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 1rem 1.25rem;
	}

	@media (width < 700px) {
		.meldung p {
			margin-inline: auto;
		}

		.knoepfe {
			justify-content: center;
			gap: 0.875rem;
		}
	}
</style>
