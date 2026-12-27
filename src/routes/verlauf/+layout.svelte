<script lang="ts">
	import { untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import FigurBild from '#lib/bausteine/Figur.svelte';
	import Verlaufsliste from '#lib/bausteine/Verlaufsliste.svelte';
	import Zurueck from '#lib/bausteine/Zurueck.svelte';
	import { quelleAus, verlaufsadresse } from '#lib/verlaufsadresse.ts';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	let ueberschrift: HTMLHeadingElement;
	let zuletztBekannte = untrack(ausAdresse);
	const { personen, bohne, gewaehlte, von } = $derived(
		data.personen ? (zuletztBekannte = ausAdresse()) : zuletztBekannte
	);
	let filterbohne = untrack(() => bohne);

	function ausAdresse() {
		const { personen, bohne } = data;
		const { searchParams } = page.url;
		const von = quelleAus(searchParams);
		const gewaehlte = personen.find(
			({ kuerzel }) => von === undefined && kuerzel === searchParams.get('person')
		);
		return { personen, bohne, gewaehlte, von };
	}

	afterNavigate(({ to }) => {
		const istFilterEntfernt = filterbohne !== undefined && bohne === undefined;
		if (istFilterEntfernt && to?.route.id === '/verlauf') {
			ueberschrift.focus({ preventScroll: true });
		}
		filterbohne = bohne;
	});
</script>

<div class={['verlauf', { offen: page.params.shotId }]}>
	<header>
		<Zurueck href="/">Start</Zurueck>
		<h1
			tabindex="-1"
			{@attach (element: HTMLHeadingElement) => {
				ueberschrift = element;
			}}
		>
			Verlauf
		</h1>
		{#if bohne}
			<a
				class="filter"
				href={verlaufsadresse({ von, kuerzel: gewaehlte?.kuerzel })}
				aria-label="Filter {bohne.name} entfernen"
				data-sveltekit-reset="false"
			>
				{bohne.name}
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" /></svg>
			</a>
		{/if}
	</header>
	<nav aria-label="Shots von" data-sveltekit-reset="false">
		<a
			href={verlaufsadresse({ bohneId: bohne?.id })}
			aria-current={(gewaehlte ?? von) ? undefined : 'page'}
		>
			Alle
		</a>
		{#each personen as { kuerzel, name, figur } (kuerzel)}
			<a
				href={verlaufsadresse({ kuerzel, bohneId: bohne?.id })}
				aria-current={kuerzel === gewaehlte?.kuerzel ? 'page' : undefined}
			>
				{#if figur}<FigurBild {figur} />{/if}
				{name}
			</a>
		{/each}
		<a
			href={verlaufsadresse({ von: 'claude', bohneId: bohne?.id })}
			aria-current={von ? 'page' : undefined}
		>
			Von Claude
		</a>
	</nav>
	{#key `${von} ${gewaehlte?.kuerzel} ${bohne?.id}`}
		<Verlaufsliste {personen} person={gewaehlte} {bohne} {von}>{@render children()}</Verlaufsliste>
	{/key}
</div>

<style>
	.verlauf {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.25rem;
		min-width: 0;
		padding: 1.5rem var(--rand) 4rem;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem clamp(1rem, 0.2rem + 3.3vw, 3rem);
	}

	nav {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem;

		& :global(.figur) {
			height: 2rem;
		}

		& :global(:is(.haltung, .lid)) {
			animation: none;
		}
	}

	h1:focus {
		outline: none;
	}

	nav a,
	.filter {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 3.25rem;
		padding: 0 1.125rem;
		border: 0.125rem solid color-mix(in oklab, var(--tinte), transparent 50%);
		border-radius: 3rem;
		color: inherit;
		font-weight: 800;
		text-decoration: none;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.filter {
		min-width: 0;
		overflow-wrap: anywhere;

		& svg {
			flex: none;
			width: 1em;
			fill: none;
			stroke: currentColor;
			stroke-width: 3.4;
			stroke-linecap: round;
		}
	}

	[aria-current] {
		--glieder: var(--grund);
		border-color: var(--tinte);
		background: var(--tinte);
		color: var(--grund);
	}

	@media (width < 1000px) {
		.offen > :is(header, nav) {
			display: none;
		}
	}

	@media (width >= 1000px) {
		.verlauf {
			grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
			grid-template-rows: auto auto 1fr;
			column-gap: 2.25rem;
			padding-bottom: 1.5rem;
		}

		header {
			grid-column: 1 / -1;
		}
	}
</style>
