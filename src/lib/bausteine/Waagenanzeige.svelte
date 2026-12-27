<script lang="ts">
	import { nachtragsweg } from '#lib/nachtragsweg.svelte.ts';
	import type { Dran } from '#lib/server/theke/index.ts';
	import { laufenderShotHolen } from '#lib/shot/laufenderShot.svelte.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import Knopf from './Knopf.svelte';

	type Props = { dran: Dran; shotLaeuft: boolean; ohneMahlgrad?: string };
	type Zustand = { gross: string; klein?: string; istBereit?: boolean };

	let { dran, shotLaeuft, ohneMahlgrad }: Props = $props();

	const BEREIT: Zustand = {
		gross: 'Genullt, kann losgehen',
		klein: 'Tasse drauf? Dann mahlen, einspannen, an der Maschine starten.',
		istBereit: true
	};
	const UNRUHIG: Zustand = {
		gross: 'Moment, ich nulle gleich',
		klein: 'Lass die Tasse kurz stehen.'
	};
	const VERPASST: Zustand = {
		gross: 'Shot nicht erkannt',
		klein: 'Tipp „Shot fertig“, dann trägst du ihn ein.'
	};
	const HOECHSTE = [BEREIT, UNRUHIG, VERPASST];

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
	const zustand = $derived.by((): Zustand => {
		if (shotLaeuft) return { gross: 'Shot läuft' };
		if (istVerpasst) return VERPASST;
		if (!ohneMahlgrad) return zustandVor();
		const { gross, istBereit } = zustandVor();
		return { gross: istBereit ? 'Genullt' : gross, klein: ohneMahlgrad, istBereit };
	});

	function zustandVor(): Zustand {
		switch (lage) {
			case 'bereit':
				return BEREIT;
			case 'unruhig':
				return UNRUHIG;
			case 'tropft':
				return { gross: 'Da tropft was' };
			case 'laeuft':
				return { gross: 'Shot läuft' };
			default:
				return lage satisfies never;
		}
	}
</script>

<div class="anzeige">
	<p class="gewicht">
		<span class="wort">Gewicht</span>
		<span class="zahl">
			{#key gewicht}<b>{gewicht}</b>{/key}<small>&nbsp;g</small>
		</span>
	</p>
	<div class="zustand">
		{#each HOECHSTE as { gross, klein, istBereit } (gross)}
			<div class="platz" aria-hidden="true">
				<p class={['gross', { istBereit }]} data-text={gross}></p>
				<p class="klein" data-text={klein}></p>
			</div>
		{/each}
		<div role="status">
			{#key zustand}
				<p class={['gross', { istBereit: zustand.istBereit }]}>{zustand.gross}</p>
				{#if zustand.klein}<p class="klein">{zustand.klein}</p>{/if}
			{/key}
		</div>
	</div>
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
		gap: 0.75rem 2rem;
		padding-top: clamp(2.25rem, 1.6rem + 2.2vw, 3.75rem);
	}

	.gewicht {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		font-size: 4rem;
		font-weight: 800;
		line-height: 1;
	}

	.wort {
		font-size: max(1.0625rem, 0.25em);
	}

	.zahl {
		display: flex;
		align-items: baseline;
		margin-left: auto;
		letter-spacing: -0.03em;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;

		& b {
			min-width: 3.4em;
			text-align: right;
		}

		& small {
			font-size: 0.45em;
			letter-spacing: 0;
		}
	}

	.zustand {
		display: grid;

		& > * {
			grid-area: 1 / 1;
		}
	}

	.platz {
		visibility: hidden;

		& [data-text]::after {
			content: attr(data-text);
		}
	}

	.gross {
		width: fit-content;
		padding: 0.1em 0.6em 0.15em;
		border: 0.1875rem solid currentColor;
		border-radius: 1em;
		font: 700 1.5rem / 1.1 var(--kopf);
	}

	.istBereit {
		border-color: var(--haupt);
		background: var(--haupt);
		color: var(--auf-haupt);

		&::before {
			content: '✓ ' / '';
		}
	}

	.klein {
		margin-top: 0.375rem;
		font-size: max(1.0625rem, 0.75em);
		text-wrap: balance;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		margin-bottom: 0.5rem;
	}

	.unsichtbar {
		visibility: hidden;
	}

	@media (width >= 700px) {
		.gewicht {
			font-size: 6rem;
		}

		.gross {
			font-size: 2.25rem;
		}

		.knoepfe {
			align-items: center;
			min-height: 6.5rem;
			margin-bottom: 0;
		}
	}

	@media (width >= 1100px) {
		.anzeige {
			grid-template: 'zustand gewicht' 'knoepfe gewicht' / 1fr auto;
		}

		.gewicht {
			flex-direction: column;
			grid-area: gewicht;
			align-self: center;
			align-items: end;
			font-size: 7.5rem;
		}

		.zustand {
			grid-area: zustand;
		}

		.knoepfe {
			grid-area: knoepfe;
		}
	}
</style>
