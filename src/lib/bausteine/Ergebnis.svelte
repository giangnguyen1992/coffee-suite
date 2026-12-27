<script lang="ts">
	import { tagesname, uhrzeit } from '#lib/datum.ts';
	import type { Figur } from '#lib/figuren.ts';
	import { BEUGUNG, GETRAENKE } from '#lib/getraenke.ts';
	import type { Antwortweg } from '#lib/nachfrageweg.svelte.ts';
	import type { Reglernachfrage } from '#lib/server/nachfrage.ts';
	import { eckdaten } from '#lib/shot/wertetext.ts';
	import { istPur } from '#lib/tippsaetze.ts';
	import FigurBild from './Figur.svelte';
	import Reglerfeld from './Reglerfeld.svelte';
	import Tippkarte from './Tippkarte.svelte';
	import VonClaude from './VonClaude.svelte';
	import Zurueck from './Zurueck.svelte';

	type Props = { nachfrage: Reglernachfrage; figur: Figur; weg: Antwortweg };

	let { nachfrage, figur, weg }: Props = $props();

	const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

	const getraenk = $derived(GETRAENKE[nachfrage.getraenk]);
	const pur = $derived(istPur(nachfrage.getraenk));
	const reihe = $derived(
		pur ? (['geschmack', 'staerke'] as const) : (['staerke', 'geschmack'] as const)
	);
	const hatNeueBeste = $derived(
		nachfrage.art === 'duell' && ['neue-beste', 'neues-ziel'].includes(nachfrage.duell.folge ?? '')
	);
	const zeigtKarte = $derived(
		nachfrage.art === 'duell' ||
			nachfrage.regler.staerke !== null ||
			nachfrage.regler.geschmack !== null
	);
	const titel = $derived.by(() => {
		if (nachfrage.art === 'regler') return `Wie war dein ${getraenk}?`;
		const { urteil, folge } = nachfrage.duell;
		switch (urteil) {
			case 'besser':
				if (folge === 'neue-beste') return 'Neuer Bester!';
				if (folge !== 'neues-ziel') return 'Der Neue schmeckt besser';
				return `Neues Ziel: ${zahlen.format(nachfrage.beste.ertrag)} g`;
			case 'gleich':
				return 'Gleichstand, der Alte bleibt';
			case 'schlechter':
				return 'Der Alte bleibt vorn';
			case 'weiss-nicht-mehr':
			case null:
				return `Dein ${getraenk}`;
			default:
				return urteil satisfies never;
		}
	});
	const unterzeile = $derived.by(() => {
		if (nachfrage.art === 'duell') {
			const { ertrag, temperatur } = nachfrage.beste;
			return `${getraenk} mit ${zahlen.format(ertrag)} g bei ${zahlen.format(temperatur)} °C`;
		}
		const { neuer, jetzt } = nachfrage;
		const wann = `${tagesname(neuer.zeitpunkt, jetzt)}, ${uhrzeit(neuer.zeitpunkt)}`;
		return `${wann}, ${eckdaten(neuer, neuer.werte.temperatur)}`;
	});
</script>

<div class="ergebnis">
	<div class="oben">
		<header>
			{#if nachfrage.art === 'duell'}
				<Zurueck onclick={weg.aendern}>Antwort ändern</Zurueck>
			{:else}
				<Zurueck href="/" ersetzt>Start</Zurueck>
			{/if}
		</header>
		<div class="held">
			<FigurBild {figur} stimmung={hatNeueBeste ? 'sieg' : 'wartet'} gleit={nachfrage.kuerzel} />
		</div>
		<div class="ansage">
			<h1 tabindex="-1">{titel}</h1>
			{#if nachfrage.art === 'duell' && nachfrage.duell.urteilVonClaude}<p><VonClaude /></p>{/if}
			<p>{unterzeile}</p>
			{#if zeigtKarte}<Tippkarte {nachfrage} {weg} />{/if}
		</div>
	</div>
	<section>
		<p>
			Magst du sagen, wie {nachfrage.art === 'duell' ? 'der Neue' : BEUGUNG[nachfrage.getraenk].es} war?
		</p>
		<div class="regler">
			{#each reihe as regler (regler)}
				<Reglerfeld
					{regler}
					istPur={pur}
					wert={weg.regler[regler]}
					setzen={(stufe) => void weg.reglerTippen(regler, stufe)}
				/>
			{/each}
		</div>
	</section>
</div>

<style>
	.ergebnis {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: 1fr auto;
	}

	.oben {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto auto 1fr;
		justify-items: center;
		gap: 0.25rem;
		padding: 1rem var(--rand) 1.25rem;
		text-align: center;
	}

	header {
		justify-self: start;
	}

	.held > :global(.figur) {
		height: clamp(5rem, 13dvh, 9rem);
	}

	.ansage {
		width: 100%;
		min-width: 0;
	}

	h1 {
		margin-bottom: 0.375rem;
		font-size: clamp(2rem, 1.4rem + 2.4vw, 4rem);

		&:focus {
			outline: none;
		}
	}

	section {
		padding: 0.75rem var(--rand) 1rem;
		background: var(--neben);
		color: var(--tinte);

		& > p {
			margin-bottom: 0.25rem;
			text-align: center;
		}
	}

	.regler {
		display: grid;
		gap: 0.5rem clamp(2rem, 5vw, 4.5rem);
	}

	@media (width >= 700px) {
		.oben {
			grid-template-columns: minmax(0, 0.6fr) minmax(0, 1fr);
			grid-template-rows: auto 1fr;
			align-items: center;
			gap: 0.5rem clamp(1.5rem, 4vw, 4rem);
			padding-top: 1.5rem;
			text-align: left;
		}

		header {
			grid-column: 1 / -1;
		}

		.held > :global(.figur) {
			height: clamp(11rem, min(26vw, 42dvh), 22rem);
		}

		.regler {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
