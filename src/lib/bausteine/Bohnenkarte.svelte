<script lang="ts">
	import type { Snippet } from 'svelte';
	import { on } from 'svelte/events';
	import { tagAlsDatum, zeitpunktAlsDatum } from '#lib/datum.ts';
	import { GETRAENKE } from '#lib/getraenke.ts';
	import { herkunftsanker } from '#lib/herkunftsanker.ts';
	import { landname } from '#lib/laender.ts';
	import type { Gefundene } from '#lib/server/bohnenkatalog/index.ts';
	import type { Kaufzeile } from '#lib/server/zeugnisstand.ts';
	import { verlaufsadresse } from '#lib/verlaufsadresse.ts';
	import Bohnenbild from './Bohnenbild.svelte';
	import Figur from './Figur.svelte';
	import KaufzeileLink from './Kaufzeile.svelte';
	import Knopf from './Knopf.svelte';
	import Krone from './Krone.svelte';
	import Roestgrad from './Roestgrad.svelte';

	type Props = {
		bohne: Gefundene;
		kaufzeilen?: Kaufzeile[];
		umgedreht: boolean;
		onumdrehen: (umgedreht: boolean) => void;
		gross?: boolean;
		knoepfe?: Snippet;
		sticker?: Snippet;
	};

	let {
		bohne,
		kaufzeilen = [],
		umgedreht,
		onumdrehen,
		gross = false,
		knoepfe,
		sticker
	}: Props = $props();

	const LISTE = new Intl.ListFormat('de');

	let dreh: HTMLElement;
	let vorn: HTMLElement;
	let hinten: HTMLElement;
	let zurueck: HTMLElement;
	let selbstGewendet = false;

	const traeumende = $derived(kaufzeilen.filter(({ istTraumbohne }) => istTraumbohne));
	const istOffen = $derived(bohne.zustand === 'offen');
	const nenntVorrat = $derived(bohne.imSchrank > (istOffen ? 0 : 1));
	const angaben = $derived(
		[
			{
				titel: 'Mahlgrad',
				zeilen: bohne.mahlgrade.map(
					({ name, getraenk, mahlgrad }) =>
						`${name}: ${GETRAENKE[getraenk]} ${mahlgrad.toLocaleString('de-DE')}`
				)
			},
			{ titel: 'Herkunft', zeilen: bohne.herkunft, istHerkunft: true },
			{ titel: 'Region', zeilen: [bohne.region] },
			{ titel: 'Bohnen', zeilen: [zusammensetzung(bohne)] },
			{ titel: 'Aufbereitung', zeilen: [bohne.aufbereitung] },
			{ titel: 'Varietät', zeilen: [bohne.varietaet] },
			{ titel: 'Anbauhöhe', zeilen: [bohne.anbauhoehe] },
			{
				titel: 'Geröstet',
				zeilen: [bohne.roestdatum && tagAlsDatum(bohne.roestdatum)],
				halbeBreite: true
			},
			{
				titel: 'Geöffnet',
				zeilen: [bohne.geoeffnetAm && zeitpunktAlsDatum(bohne.geoeffnetAm)],
				halbeBreite: true
			}
		]
			.map((angabe) => ({ ...angabe, zeilen: angabe.zeilen.filter(Boolean) }))
			.filter(({ zeilen }) => zeilen.length > 0)
	);

	$effect(fokusMitnehmen);

	function fokusMitnehmen() {
		const [sichtbare, abgewandte] = umgedreht ? [zurueck, vorn] : [vorn, hinten];
		if (selbstGewendet || abgewandte.contains(document.activeElement)) {
			sichtbare.focus({ preventScroll: true });
		}
		selbstGewendet = false;
	}

	function wenden() {
		selbstGewendet = true;
		onumdrehen(!umgedreht);
	}

	function imDrehenUmdrehen(karte: HTMLElement) {
		return on(karte, 'click', ({ target }) => {
			const trifftKnopf = target instanceof Element && target.closest('a, button');
			const drehtSich = [dreh, vorn, hinten].some((teil) => teil.getAnimations().length > 0);
			if (drehtSich && !trifftKnopf) wenden();
		});
	}

	function zusammensetzung({ arabicaAnteil, entkoffeiniert }: Gefundene): string {
		const arabica = arabicaAnteil ?? 0;
		const robusta = arabicaAnteil === null ? 0 : 100 - arabicaAnteil;
		return [
			arabica > 0 && `${arabica}\u00a0%\u00a0Arabica`,
			robusta > 0 && `${robusta}\u00a0%\u00a0Robusta`,
			entkoffeiniert && 'entkoffeiniert'
		]
			.filter(Boolean)
			.join(', ');
	}
</script>

<article class={['karte', { umgedreht, gross }]} data-bohne={bohne.id} {@attach imDrehenUmdrehen}>
	<div
		class="dreh"
		{@attach (element: HTMLElement) => {
			dreh = element;
		}}
	>
		<button
			type="button"
			id="bohne-{bohne.id}"
			class="vorn"
			inert={umgedreht}
			onclick={wenden}
			{@attach (element: HTMLElement) => {
				vorn = element;
			}}
		>
			<Bohnenbild {bohne} laden={gross ? 'zuerst' : istOffen ? undefined : 'lazy'}>
				{#if istOffen}<strong class="aufkleber">offen</strong>{/if}
				{#if traeumende.length > 0}
					<span class="krone"><Krone /></span>
					<span class="traeumende">
						<span class="versteckt">
							Traumbohne von {LISTE.format(traeumende.map(({ name }) => name))}
						</span>
						{#each traeumende as { kuerzel, figur } (kuerzel)}
							<span class="figurbild"><Figur {figur} stimmung="sieg" still /></span>
						{/each}
					</span>
				{/if}
			</Bohnenbild>
			<span class="schild">
				{#if bohne.roesterei}<span>{bohne.roesterei}</span>{/if}
				<b>{bohne.name}</b>
				<Roestgrad roestgrad={bohne.roestgrad} />
				{#if bohne.geschmackswoerter.length > 0}
					<span>{bohne.geschmackswoerter.slice(0, 3).join(', ')}</span>
				{/if}
				{#if nenntVorrat}<span class="vorrat">{bohne.imSchrank} im Schrank</span>{/if}
			</span>
			{@render sticker?.()}
		</button>

		<div
			class="hinten"
			inert={!umgedreht}
			{@attach (element: HTMLElement) => {
				hinten = element;
			}}
		>
			<div class="kopf">
				<b>{bohne.name}</b>
				<button
					type="button"
					class="zurueck"
					aria-label="Karte umdrehen"
					onclick={wenden}
					{@attach (element: HTMLElement) => {
						zurueck = element;
					}}
				>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3L19.5 9M19.5 4v5h-5" />
					</svg>
				</button>
			</div>
			<dl>
				{#each angaben as { titel, zeilen, halbeBreite, istHerkunft } (titel)}
					<div class={{ halb: halbeBreite }}>
						<dt>{titel}</dt>
						{#if istHerkunft}
							<dd class="laender">
								{#each bohne.herkunft as herkunft (herkunft)}
									<a href="/bohnen/weltkarte{herkunftsanker(herkunft)}">{landname(herkunft)}</a>
								{/each}
							</dd>
						{:else}
							{#each zeilen as zeile (zeile)}<dd>{zeile}</dd>{/each}
						{/if}
					</div>
				{/each}
				{#if bohne.shoplink}
					<div>
						<dt>Shop</dt>
						<dd>
							<a href={bohne.shoplink} target="_blank" rel="noreferrer">
								{new URL(bohne.shoplink).hostname.replace(/^www\./, '')}
							</a>
						</dd>
					</div>
				{/if}
			</dl>
			{#if kaufzeilen.length > 0}
				<div class="kaufzeilen">
					{#each kaufzeilen as zeile (zeile.kuerzel)}<KaufzeileLink {zeile} />{/each}
				</div>
			{/if}
			<div class="knoepfe">
				<Knopf klein leise href="/bohnen/{bohne.id}/aendern">Ändern</Knopf>
				<Knopf klein leise href={verlaufsadresse({ bohneId: bohne.id })}>Verlauf</Knopf>
				{@render knoepfe?.()}
			</div>
		</div>
	</div>
</article>

<style>
	.karte {
		height: 100%;
		perspective: 75rem;
		font-size: 1.125rem;
		line-height: 1.2;
		overflow-wrap: anywhere;
	}

	.gross {
		font-size: 1.25rem;
	}

	.dreh {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		height: 100%;
	}

	.vorn,
	.hinten {
		grid-area: 1 / 1;
		border-radius: 1.875rem;
		background: var(--tafel);
		box-shadow: 0 0.5rem 0 #0000002b;
		color: var(--auf-tafel);
	}

	.vorn {
		--bildecken: 1.875rem 1.875rem 0 0;
		display: flex;
		flex-direction: column;
		padding: 0;
		border: 0;
		font: inherit;
		text-align: left;
		cursor: pointer;
		touch-action: manipulation;
		scroll-margin: 2rem;
		-webkit-tap-highlight-color: transparent;
	}

	.aufkleber {
		position: absolute;
		top: 0.75rem;
		right: 0.75rem;
		padding: 0.875rem 0.75rem;
		border-radius: 50%;
		background: var(--haupt);
		color: var(--auf-haupt);
		font: 700 1.375rem / 1 var(--kopf);
		rotate: 12deg;
	}

	.krone {
		position: absolute;
		top: 2%;
		left: 35%;
		width: 30%;
	}

	.traeumende {
		position: absolute;
		right: 0.75rem;
		bottom: 0.625rem;
		display: flex;
	}

	.figurbild {
		width: 3.25rem;
	}

	.versteckt {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.schild {
		display: grid;
		justify-items: start;
		gap: 0.3em;
		padding: 0.875rem 1.25rem 1.25rem;
	}

	b {
		font: 700 1.75em / 1.1 var(--kopf);
		hyphens: auto;
	}

	.vorrat {
		margin-top: 0.25rem;
		padding: 0.25rem 0.75rem;
		border-radius: 1rem;
		background: color-mix(in srgb, currentColor, transparent 88%);
	}

	.hinten {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 1.25rem;
	}

	.kopf {
		display: flex;
		align-items: start;
		justify-content: space-between;
		gap: 0.5rem;

		& b {
			min-width: 0;
			font-size: 1.5em;
		}
	}

	.zurueck {
		flex: none;
		width: 3rem;
		height: 3rem;
		margin: -0.5rem -0.5rem 0 0;
		padding: 0.625rem;
		border: 0;
		border-radius: 50%;
		background: none;
		color: inherit;
		cursor: pointer;
		touch-action: manipulation;

		& svg {
			display: block;
			fill: none;
			stroke: currentColor;
			stroke-width: 2.6;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
	}

	dl {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem;
		margin: 0;

		& div:not(.halb) {
			grid-column: 1 / -1;
		}
	}

	dt {
		font-size: 0.8125em;
		opacity: 0.8;
	}

	dd {
		margin: 0;

		& a {
			display: inline-block;
			margin: -0.375rem 0;
			padding: 0.375rem 0;
			color: inherit;
		}
	}

	.laender {
		display: flex;
		flex-wrap: wrap;
		gap: 0 0.75em;
	}

	.kaufzeilen {
		display: grid;
		gap: 0.375rem;
		margin-top: auto;
	}

	.kaufzeilen + .knoepfe {
		margin-top: 0;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		gap: 1rem 0.5rem;
		margin-top: auto;
		padding-top: 0.25rem;
	}

	@media (prefers-reduced-motion: no-preference) {
		.dreh {
			transform-style: preserve-3d;
			transition: transform 0.6s cubic-bezier(0.5, -0.2, 0.3, 1.3);
		}

		.vorn,
		.hinten {
			backface-visibility: hidden;
		}

		.hinten,
		.umgedreht .dreh {
			transform: rotateY(180deg);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.vorn,
		.hinten {
			transition: opacity 0.25s;
		}

		.hinten,
		.umgedreht .vorn {
			opacity: 0;
		}

		.umgedreht .hinten {
			opacity: 1;
		}
	}
</style>
