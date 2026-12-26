<script lang="ts">
	import { untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { istRuhig } from '#lib/albummomente.svelte.ts';
	import {
		EINFAERBUNGEN,
		farbeVon,
		gruppeVon,
		legendeZu,
		type Einfaerbung
	} from '#lib/einfaerbung.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { geschmacksstand } from '#lib/geschmack.remote.ts';
	import { KAUFURTEILE, STUFEN } from '#lib/geschmackssaetze.ts';
	import { landname } from '#lib/laender.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import type { Geschmacksbohne, Geschmacksstand } from '#lib/server/geschmacksstand.ts';
	import { wessen } from '#lib/wessen.ts';
	import Bohnengruppe from './Bohnengruppe.svelte';
	import Geschmackskarte from './Geschmackskarte.svelte';
	import Geschmackspunkt from './Geschmackspunkt.svelte';
	import Personenkopf from './Personenkopf.svelte';
	import Steckbrief from './Steckbrief.svelte';

	let { geladen }: { geladen: Geschmacksstand } = $props();

	const VON_IMMER_BIS_NIE = STUFEN.toReversed();

	const frisch = untrack(() => frischHalten(geschmacksstand(geladen.person.kuerzel), geladen));

	let ueberschrift: HTMLHeadingElement;
	let karte: HTMLElement;
	let einfaerbung = $state<Einfaerbung>('kaufurteil');
	let angetippteGruppe = $state<string>();
	let angetippteBohne = $state<number>();

	const { person, bohnen, lieblingsecken } = $derived(frisch.stand);
	const legende = $derived(legendeZu(bohnen, einfaerbung));
	const ohneAngabe = $derived(
		bohnen.filter((bohne) => gruppeVon(bohne, einfaerbung) === null).length
	);
	const hervorgehobene = $derived(legende.find(({ gruppe }) => gruppe === angetippteGruppe));
	const gewaehlte = $derived(bohnen.find(({ bohneId }) => bohneId === angetippteBohne));
	const gezeigte = $derived(
		bohnen.map((bohne) => ({
			...bohne,
			farbe: farbeVon(bohne, einfaerbung),
			istBlass:
				hervorgehobene !== undefined &&
				bohne !== gewaehlte &&
				gruppeVon(bohne, einfaerbung) !== hervorgehobene.gruppe
		}))
	);
	const bohneInDerAdresse = $derived(
		page.url.searchParams.has('bohne') ? Number(page.url.searchParams.get('bohne')) : undefined
	);

	beiRueckkehr(() => void frisch.auffrischen());

	afterNavigate(({ from }) => {
		if (from && document.activeElement === document.body) {
			ueberschrift.focus({ preventScroll: true });
		}
	});

	function einfaerben(neue: Einfaerbung) {
		einfaerbung = neue;
		angetippteGruppe = undefined;
	}

	function aufDerKarteZeigen(bohneId: number) {
		angetippteBohne = bohneId;
		karte.scrollIntoView({ block: 'center', behavior: istRuhig() ? 'instant' : 'smooth' });
	}

	function angabenZu({ karte: { roesterei, roestgrad, aufbereitung, herkunft } }: Geschmacksbohne) {
		const laender = herkunft.map(landname);
		return [roesterei, `${roestgrad} geröstet`, aufbereitung, ...laender]
			.filter(Boolean)
			.join(', ');
	}
</script>

<svelte:head>
	<title>Mein Geschmack, {person.name} · Bohnzo</title>
</svelte:head>

<div class="geschmack">
	<div class="breit"><Personenkopf kuerzel={person.kuerzel} bohneId={bohneInDerAdresse} /></div>
	<section class="tafel" aria-labelledby="geschmack-titel">
		<header>
			<h1
				id="geschmack-titel"
				tabindex="-1"
				{@attach (element: HTMLHeadingElement) => {
					ueberschrift = element;
				}}
			>
				{wessen(person.name)} Geschmack
			</h1>
			{#if bohnen.length > 0}
				<div class="faerben" role="group" aria-label="Färben nach">
					{#each EINFAERBUNGEN as { einfaerbung: eine, name } (eine)}
						<button
							type="button"
							aria-pressed={eine === einfaerbung}
							onclick={() => einfaerben(eine)}
						>
							{name}
						</button>
					{/each}
				</div>
			{/if}
		</header>
		<div
			class="karte"
			{@attach (element: HTMLElement) => {
				karte = element;
			}}
		>
			<Geschmackskarte
				bohnen={gezeigte}
				gewaehlt={gewaehlte?.bohneId}
				eigene={{ kuerzel: person.kuerzel, lieblingsecken }}
				antippen={(_, naechste) => {
					angetippteBohne = naechste;
				}}
			/>
		</div>
		{#if bohnen.length > 0}
			<div class="legende" role="group" aria-label="Hervorheben">
				{#each legende as { gruppe, name, farbe, anzahl } (gruppe)}
					{const form = $derived(STUFEN.find((stufe) => stufe === gruppe) ?? 'immer-wieder')}
					<button
						type="button"
						aria-pressed={gruppe === hervorgehobene?.gruppe}
						onclick={() => {
							angetippteGruppe = gruppe === hervorgehobene?.gruppe ? undefined : gruppe;
						}}
					>
						<span class="zeichen"><Geschmackspunkt kaufurteil={form} {farbe} /></span>
						{name}
						<small>{anzahl}</small>
					</button>
				{/each}
				{#if ohneAngabe > 0}
					<span>
						{ohneAngabe}
						{einfaerbung === 'erdteil' ? 'gemischt oder unbekannt' : 'ohne Angabe'}
					</span>
				{/if}
				{#if einfaerbung !== 'kaufurteil' && bohnen.some(({ kaufurteil }) => kaufurteil === 'nicht-nochmal')}
					<span>
						<span class="zeichen"><Geschmackspunkt kaufurteil="nicht-nochmal" farbe={null} /></span>
						{KAUFURTEILE['nicht-nochmal']}
					</span>
				{/if}
			</div>
			<div class="auskunft" aria-live="polite">
				{#if gewaehlte}
					<p><b>{gewaehlte.bohne}</b></p>
					<p>{angabenZu(gewaehlte)}</p>
					<p>{KAUFURTEILE[gewaehlte.kaufurteil]}</p>
				{:else}
					<p>
						Tipp eine Bohne an, dann steht hier, welche es ist.
						{#if lieblingsecken.length === 0}
							Eine Lieblingsecke entsteht, wenn drei Bohnen mit „Immer wieder“ nah beieinander
							liegen.
						{/if}
					</p>
				{/if}
			</div>
		{/if}
	</section>
	<Steckbrief stand={frisch.stand} />
	{#if bohnen.length > 0}
		<div class="breit gruppen">
			{#each VON_IMMER_BIS_NIE as kaufurteil (kaufurteil)}
				{const eigene = $derived(bohnen.filter((bohne) => bohne.kaufurteil === kaufurteil))}
				{#if eigene.length > 0}
					<Bohnengruppe
						{kaufurteil}
						bohnen={eigene}
						gewaehlt={gewaehlte?.bohneId}
						waehlen={aufDerKarteZeigen}
					/>
				{/if}
			{/each}
		</div>
	{/if}
</div>

<style>
	.geschmack {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.875rem;
		min-width: 0;
		padding: 0.75rem var(--rand) 3rem;
	}

	.tafel {
		--innen: clamp(0.75rem, 0.5rem + 1vw, 1.25rem);
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.5rem;
		align-self: start;
		margin-inline: calc(var(--rand) * -0.5);
		padding: var(--innen);
		border-radius: clamp(1.75rem, 1.4rem + 1.4vw, 2.75rem);
		background: var(--tafel);
		color: var(--auf-tafel);
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem 1rem;
	}

	h1 {
		padding-left: 0.375rem;
		font-size: clamp(1.625rem, 1.2rem + 1.6vw, 2.5rem);
		overflow-wrap: anywhere;
	}

	h1:focus {
		outline: none;
	}

	.karte {
		display: grid;
		height: clamp(22rem, 18.75rem + 13.5vw, 31rem);
	}

	.faerben,
	.legende {
		display: flex;
		flex-wrap: wrap;
		gap: 0.125rem;
		font-size: clamp(0.9375rem, 0.75rem + 0.6vw, 1.25rem);
	}

	.legende > span {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		padding: 0 0.625rem;
	}

	button {
		display: flex;
		align-items: center;
		gap: 0.375rem;
		min-height: 2.75rem;
		padding: 0 clamp(0.5rem, 0.2rem + 1vw, 1.125rem);
		border: 0;
		border-radius: 3rem;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		&:focus-visible {
			outline-color: currentColor;
		}
	}

	.faerben [aria-pressed='true'] {
		background: var(--auf-tafel);
		color: var(--tafel);
	}

	.legende [aria-pressed='true'] {
		background: color-mix(in oklab, var(--auf-tafel), transparent 84%);
	}

	.zeichen {
		flex: none;
		width: 1.125em;
	}

	.auskunft {
		min-height: calc(4lh + 0.5rem);
		padding: 0.25rem 0.625rem;
		font-size: clamp(1.0625rem, 0.9rem + 0.6vw, 1.375rem);
		line-height: 1.25;
		overflow-wrap: anywhere;
	}

	.gruppen {
		display: grid;
		gap: 1.75rem;
		margin-top: 1rem;
	}

	@media (width >= 1000px) {
		.geschmack {
			grid-template-columns: minmax(0, 1.9fr) minmax(0, 1fr);
			gap: 1.5rem clamp(1.5rem, 2.2vw, 2.5rem);
			padding-block: 1.5rem;
		}

		.tafel {
			margin-inline: 0;
		}

		.breit {
			grid-column: 1 / -1;
		}

		.auskunft {
			min-height: calc(3lh + 0.5rem);
		}

		.gruppen {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			align-items: start;
		}
	}
</style>
