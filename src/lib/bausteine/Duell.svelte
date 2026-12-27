<script lang="ts">
	import { tagesname, uhrzeit } from '#lib/datum.ts';
	import type { Figur, Stimmung } from '#lib/figuren.ts';
	import { GETRAENKE } from '#lib/getraenke.ts';
	import type { Duellantwort, Duellurteil } from '#lib/nachfrageweg.svelte.ts';
	import type { Getrunkener, Nachfrage } from '#lib/server/nachfrage.ts';
	import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';
	import { eckdaten } from '#lib/shot/wertetext.ts';
	import { unterschied } from '#lib/tippsaetze.ts';
	import Buehne from './Buehne.svelte';
	import FigurBild from './Figur.svelte';
	import { kroneWerfen } from './gleiten.ts';
	import Knopf from './Knopf.svelte';
	import Krone from './Krone.svelte';
	import VonClaude from './VonClaude.svelte';
	import Zurueck from './Zurueck.svelte';

	type Props = {
		nachfrage: Extract<Nachfrage, { art: 'duell' }>;
		figur: Figur;
		gewaehlt: Duellurteil | null;
		ansage: string;
		waehlen: (urteil: Duellantwort) => void;
	};
	type Seite = { urteil: 'besser' | 'schlechter'; name: string; getrunkener: Getrunkener };

	let { nachfrage, figur, gewaehlt, ansage, waehlen }: Props = $props();

	const TASSENRAND: Record<Getraenk, number> = {
		'flat-white': 31,
		cappuccino: 19,
		latte: 10,
		espresso: 44
	};

	let tassen: HTMLElement;
	let kroneLagBei: DOMRect | undefined;
	let flug: Animation | undefined;
	let haelt = $state<Stimmung>();

	const getraenk = $derived(nachfrage.getraenk);
	const neuerHatKrone = $derived(gewaehlt === 'besser' && nachfrage.duell.zaehlt);
	const urteilVonClaude = $derived(
		nachfrage.duell.urteilVonClaude && gewaehlt === nachfrage.duell.urteil
	);
	const anders = $derived(unterschied(nachfrage.duell.alter.werte, nachfrage.neuer.werte));
	const seiten = $derived<[Seite, Seite]>([
		{ urteil: 'besser', name: 'Der Neue', getrunkener: nachfrage.neuer },
		{ urteil: 'schlechter', name: 'Dein Bester bisher', getrunkener: nachfrage.duell.alter }
	]);
	const richter = $derived.by((): Stimmung => {
		if (haelt) return haelt;
		if (gewaehlt === null) return 'fragt';
		return gewaehlt === 'besser' ? 'sieg' : 'wartet';
	});

	$effect(kroneFliegenLassen);

	function tippen(urteil: Duellantwort) {
		kroneLagBei = tassen.querySelector('.krone')?.getBoundingClientRect();
		const davor = { richter, neuerHatKrone };
		waehlen(urteil);
		if (neuerHatKrone !== davor.neuerHatKrone) haelt = davor.richter;
	}

	function kroneFliegenLassen() {
		void neuerHatKrone;
		const krone = tassen.querySelector('.krone');
		if (!krone || !kroneLagBei) {
			haelt = undefined;
			return;
		}
		const neuer = kroneWerfen(krone, kroneLagBei);
		kroneLagBei = undefined;
		flug = neuer;
		neuer.onfinish = () => {
			if (flug === neuer) haelt = undefined;
		};
	}

	function stimmungVon({ urteil }: Seite): Stimmung {
		if (gewaehlt === null) return urteil === 'besser' ? 'laeuft' : 'wartet';
		if (gewaehlt === 'gleich' || gewaehlt === 'weiss-nicht-mehr') return 'wartet';
		return gewaehlt === urteil ? 'sieg' : 'pech';
	}
</script>

<Buehne schmal>
	{#snippet grund()}
		<div class="duell">
			<header><Zurueck href="/" ersetzt={gewaehlt !== null}>Start</Zurueck></header>
			<div class="frage">
				<h1 tabindex="-1">Welcher {GETRAENKE[getraenk]} war besser?</h1>
				<p>mit {nachfrage.bohne}</p>
			</div>
			<div
				class={['tassen', { fliegt: haelt }]}
				{@attach (element: HTMLElement) => {
					tassen = element;
				}}
			>
				{@render tasse(seiten[0])}
				<div class="mitte">
					<div class="richter">
						<FigurBild {figur} stimmung={richter} gleit={nachfrage.kuerzel} />
					</div>
					<Knopf sanft gedrueckt={gewaehlt === 'gleich'} onclick={() => tippen('gleich')}>
						Gleich gut
					</Knopf>
					{#if urteilVonClaude && gewaehlt === 'gleich'}<VonClaude />{/if}
				</div>
				{@render tasse(seiten[1])}
			</div>
			{#if anders}<p class="anders">Der Neue: {anders}.</p>{/if}
		</div>
	{/snippet}
	{#snippet band()}
		<div class="band">
			<p role="status">{ansage}</p>
			<div class="ohne-urteil">
				<Knopf leise klein onclick={() => tippen('weiss-nicht-mehr')}>Weiß nicht mehr</Knopf>
				{#if urteilVonClaude && gewaehlt === 'weiss-nicht-mehr'}<VonClaude />{/if}
				<Knopf leise klein onclick={() => tippen('verunglueckt')}>Verunglückt</Knopf>
			</div>
		</div>
	{/snippet}
</Buehne>

{#snippet tasse(seite: Seite)}
	{const { urteil, name, getrunkener } = $derived(seite)}
	{const verliert = $derived(stimmungVon(seite) === 'pech')}
	<button
		class={['gegner', urteil, { verliert }]}
		type="button"
		aria-pressed={gewaehlt === urteil}
		onclick={() => tippen(urteil)}
	>
		<span class="inhalt">
			<span class="gefaess" style:--rand="{TASSENRAND[getraenk]}%">
				<FigurBild figur={getraenk} stimmung={stimmungVon(seite)} />
				{#if neuerHatKrone === (urteil === 'besser')}
					<span class="krone"><Krone huepft={stimmungVon(seite) === 'sieg'} /></span>
				{/if}
			</span>
			<b>{name}</b>
			{#if urteilVonClaude && gewaehlt === urteil}<VonClaude />{/if}
			<small>
				{tagesname(getrunkener.zeitpunkt, nachfrage.jetzt)}, {uhrzeit(getrunkener.zeitpunkt)}
			</small>
			<small>{eckdaten(getrunkener, getrunkener.werte.temperatur)}</small>
		</span>
	</button>
{/snippet}

<style>
	.duell {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto auto 1fr auto;
		place-self: stretch;
		gap: 0.75rem;
	}

	header {
		position: relative;
		z-index: 1;
		justify-self: start;
	}

	.frage {
		text-align: center;

		& h1:focus {
			outline: none;
		}
	}

	.tassen {
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-content: center;
		align-items: start;
		gap: 0.75rem 0.5rem;
		margin-inline: calc(var(--rand) * -0.5);
	}

	.gegner {
		position: relative;
		isolation: isolate;
		display: grid;
		align-content: start;
		align-self: stretch;
		padding: 0;
		border: 0;
		border-radius: clamp(1.75rem, 1.2rem + 2vw, 3rem);
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		&::before {
			content: '';
			position: absolute;
			inset: 0;
			z-index: -1;
			border-radius: inherit;
			background: var(--tafel);
			opacity: 0;
		}

		&[aria-pressed='true'] {
			color: var(--auf-tafel);

			&::before {
				opacity: 1;
			}
		}

		&:active::before {
			opacity: 1;
		}
	}

	.besser[aria-pressed='true'] {
		z-index: 1;
	}

	.inhalt {
		display: grid;
		justify-items: center;
		padding: 0.75rem 0.25rem 1rem;
		line-height: 1.2;
		pointer-events: none;
	}

	.verliert .inhalt {
		opacity: 0.8;
	}

	.gefaess {
		position: relative;
		display: block;

		& > :global(.figur) {
			height: clamp(8.5rem, min(44vw, 32dvh), 19rem);
		}
	}

	.krone {
		position: absolute;
		top: calc(var(--rand) - 13%);
		left: 24%;
		width: 42%;
		rotate: -8deg;
	}

	b {
		margin-top: 0.5rem;
		font: 700 clamp(1.375rem, 1rem + 1.6vw, 2.5rem) / 1.1 var(--kopf);
	}

	small {
		font-size: clamp(1rem, 0.8rem + 0.8vw, 1.625rem);
		text-wrap: balance;
	}

	.mitte {
		grid-area: 2 / 1 / auto / -1;
		display: grid;
		justify-items: center;
		gap: 1.125rem;
	}

	.richter {
		display: none;

		& > :global(.figur) {
			height: clamp(7rem, 22dvh, 13rem);
		}
	}

	.fliegt .richter {
		& :global(.haltung) {
			animation-play-state: paused;
		}

		& :global(.lid) {
			animation: none;
		}
	}

	.anders {
		padding-bottom: 0.5rem;
		text-align: center;
		text-wrap: balance;
	}

	.band {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		padding-top: clamp(2rem, 1.5rem + 1.6vw, 3rem);
	}

	.ohne-urteil {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
	}

	@media (width >= 700px) {
		.frage {
			margin-top: -2.5rem;
		}

		.tassen {
			grid-template-columns: 1fr minmax(11rem, 0.6fr) 1fr;
			align-items: center;
			margin-inline: 0;
		}

		.mitte {
			grid-area: auto;
		}

		.richter {
			display: block;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.gegner :global(.pech .haltung) {
			transform: none;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.verliert .inhalt {
			transform: scale(0.88);
		}

		.inhalt {
			transition:
				transform 0.4s cubic-bezier(0.3, 1.4, 0.5, 1),
				opacity 0.3s;
		}
	}
</style>
