<script lang="ts">
	import { nachtragsweg } from '#lib/nachtragsweg.svelte.ts';
	import type { Dran } from '#lib/server/theke/index.ts';
	import { laufenderShotHolen } from '#lib/shot/laufenderShot.svelte.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import Knopf from './Knopf.svelte';

	type Props = { dran: Dran; shotLaeuft: boolean; ohneMahlgrad?: string };

	let { dran, shotLaeuft, ohneMahlgrad }: Props = $props();

	const zahlen = new Intl.NumberFormat('de-DE', {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1,
		signDisplay: 'negative'
	});

	const waage = waageHolen();
	const shot = laufenderShotHolen();

	const lage = $derived(shot.lage?.art ?? 'unruhig');
	const abstand = $derived((shot.punkte.at(-1)?.[1] ?? 0) - (shot.lage?.nullpunkt ?? 0));
	const gewicht = $derived(zahlen.format(abstand).replace('-', '−'));
	const istVerpasst = $derived(!ohneMahlgrad && shot.verpassteBestellung === dran.id);
	const darfTarieren = $derived(lage === 'bereit' || lage === 'unruhig');
	const warnung = $derived(shotLaeuft ? undefined : ohneMahlgrad);
	const istBereit = $derived(!shotLaeuft && !istVerpasst && !ohneMahlgrad && lage === 'bereit');
	const zustand = $derived.by(() => {
		if (shotLaeuft) return 'Shot läuft';
		return istVerpasst ? 'Shot nicht erkannt' : zustandVor();
	});

	function zustandVor(): string {
		switch (lage) {
			case 'bereit':
				return ohneMahlgrad ? 'Genullt' : 'Genullt, kann losgehen';
			case 'unruhig':
				return 'Moment, ich nulle gleich';
			case 'tropft':
				return 'Da tropft was';
			case 'laeuft':
				return 'Shot läuft';
			default:
				return lage satisfies never;
		}
	}
</script>

<div class={['anzeige', { 'ohne-mahlgrad': ohneMahlgrad }]}>
	<div role="status">
		{#key zustand}
			<p class={{ versteckt: istBereit || warnung }}>{zustand}</p>
			{#if istVerpasst}
				<p class="versteckt">Tipp „Shot fertig“, dann trägst du ihn ein.</p>
			{/if}
		{/key}
		{#if warnung}<p class="warnung">{warnung}</p>{/if}
	</div>
	<p class={['gewicht', { bereit: istBereit }]}>
		<span class="versteckt">Gewicht</span>
		{#key gewicht}<b>{gewicht}</b>{/key}<small>&nbsp;g</small>
	</p>
	{#key shotLaeuft}
		<div class={['knoepfe', { unsichtbar: shotLaeuft }]}>
			<Knopf leise gesperrt={!darfTarieren} onclick={waage.tarieren}>Tara</Knopf>
			{#if !ohneMahlgrad}
				<Knopf leise={!istVerpasst} onclick={() => nachtragsweg.shotFertig(dran)}>
					Shot fertig
				</Knopf>
			{/if}
		</div>
	{/key}
</div>

<style>
	.anzeige {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		gap: 0.75rem 1rem;
		padding-top: clamp(2.25rem, 1.6rem + 2.2vw, 3.75rem);
		text-wrap: balance;
	}

	[role='status'] {
		font-size: 1.125rem;
	}

	.warnung {
		font-size: 1rem;
	}

	.gewicht {
		font-size: 4rem;
		font-weight: 800;
		line-height: 1;
		letter-spacing: -0.03em;
		text-align: right;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;

		& small {
			font-size: 0.45em;
			letter-spacing: 0;
		}
	}

	.bereit {
		color: var(--haupt);
	}

	.knoepfe {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		margin-bottom: 0.5rem;
	}

	.unsichtbar {
		visibility: hidden;
	}

	@media (width < 700px) {
		.ohne-mahlgrad {
			grid-template-rows: 4rem auto;

			& [role='status'] {
				grid-column: 1 / -1;
			}

			& .gewicht {
				grid-area: 2 / 2;
			}

			& .knoepfe {
				grid-area: 2 / 1;
			}
		}
	}

	@media (width >= 700px) {
		[role='status'],
		.warnung {
			font-size: inherit;
		}

		.gewicht {
			font-size: 6rem;
		}
	}

	@media (width >= 1100px) {
		.anzeige {
			grid-template-columns: auto minmax(0, 1fr) auto;
		}

		.gewicht {
			grid-area: 1 / 3;
			font-size: 7.5rem;
		}

		.knoepfe {
			grid-area: 1 / 1;
			margin-bottom: 0;
		}

		[role='status'] {
			grid-area: 1 / 2;
		}
	}
</style>
