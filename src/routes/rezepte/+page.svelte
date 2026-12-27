<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import Auswahl from '#lib/bausteine/Auswahl.svelte';
	import FigurBild from '#lib/bausteine/Figur.svelte';
	import Gefaess from '#lib/bausteine/Gefaess.svelte';
	import Personenkopf from '#lib/bausteine/Personenkopf.svelte';
	import Rezepttafel from '#lib/bausteine/Rezepttafel.svelte';
	import type { Figur } from '#lib/figuren.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import { GETRAENKE, REIHENFOLGE } from '#lib/getraenke.ts';
	import { figurWaehlen } from '#lib/rezeptbuch.remote.ts';
	import { rezepteadresse } from '#lib/rezepteadresse.ts';
	import { rezepttheke } from '#lib/rezeptweg.svelte.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const { theke } = rezepttheke();

	let ueberschrift: HTMLHeadingElement;
	let sucht = $state(false);

	const seite = $derived(data.seite);
	const kuerzel = $derived(seite.person.kuerzel);
	const bohneId = $derived(seite.bohne?.id);
	const personen = $derived(theke.stand.personen);
	const person = $derived(personen.find((eine) => eine.kuerzel === kuerzel));

	afterNavigate(({ from }) => {
		if (from && document.activeElement === document.body) {
			ueberschrift.focus({ preventScroll: true });
		}
	});

	function auswahlOeffnen() {
		sucht = true;
		void theke.auffrischen();
	}

	async function waehlen(figur: Figur) {
		try {
			return await theke.mitFrischemStand(() => figurWaehlen({ kuerzel, figur }));
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
			await theke.auffrischen();
			return theke.istFrisch && person?.figur === figur ? 'gewaehlt' : 'keine-antwort';
		}
	}
</script>

<svelte:head>
	<title>Meine Rezepte, {seite.person.name} · Bohnzo</title>
</svelte:head>

<div class="rezepte">
	<div class="oben"><Personenkopf {kuerzel} {bohneId} /></div>
	<aside>
		<div class="kopf">
			<button class="figurwahl" type="button" onclick={auswahlOeffnen}>
				{#if person?.figur}<FigurBild figur={person.figur} />{/if}
				<span>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.500z" />
					</svg>
					Figur ändern
				</span>
			</button>
			<h1
				tabindex="-1"
				{@attach (element: HTMLHeadingElement) => {
					ueberschrift = element;
				}}
			>
				{seite.person.name}
			</h1>
		</div>
		<nav aria-label="Getränk" data-sveltekit-reset="false">
			{#each REIHENFOLGE as getraenk (getraenk)}
				<a
					href={rezepteadresse({ kuerzel, getraenk, bohneId })}
					aria-current={getraenk === seite.getraenk ? 'page' : undefined}
				>
					<Gefaess {getraenk} />
					{GETRAENKE[getraenk]}
				</a>
			{/each}
		</nav>
	</aside>
	<div class="rechts">
		{#key `${kuerzel} ${seite.getraenk} ${bohneId}`}
			<Rezepttafel geladen={seite} />
		{/key}
	</div>
</div>

{#if sucht && person}
	<Auswahl
		{person}
		{personen}
		{waehlen}
		ongewaehlt={() => {}}
		onclose={() => {
			sucht = false;
		}}
	/>
{/if}

<style>
	.rezepte {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.875rem;
		min-width: 0;
		padding: 0.75rem var(--rand) 3rem;
	}

	.oben {
		grid-column: 1 / -1;
	}

	aside {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 0.375rem;
	}

	.kopf {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		width: 100%;
	}

	.figurwahl {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0;
		border: 0;
		border-radius: 1.5rem;
		background: none;
		color: inherit;
		font: 700 1.125rem / 1.1 var(--kopf);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		& > :global(.figur) {
			height: 5rem;
		}

		& span {
			display: flex;
			align-items: center;
			gap: 0.375em;
			text-decoration: underline;
			text-decoration-thickness: 0.125em;
			text-underline-offset: 0.2em;
			white-space: nowrap;
		}

		& svg {
			width: 1.25em;
			fill: none;
			stroke: currentColor;
			stroke-width: 2.2;
			stroke-linejoin: round;
		}
	}

	h1 {
		order: -1;
		margin-right: auto;
		font-size: clamp(2rem, 1.3rem + 2.4vw, 3.5rem);
	}

	h1:focus {
		outline: none;
	}

	nav {
		display: grid;
		grid-template-columns: repeat(4, minmax(0, 1fr));
		gap: 0.375rem;
		width: 100%;
	}

	nav a {
		display: grid;
		justify-items: center;
		gap: 0.25rem;
		min-width: 0;
		padding: 0.375rem 0.125rem 0.5rem;
		border-radius: 1.25rem;
		color: inherit;
		font: 600 clamp(0.875rem, 0.7rem + 0.7vw, 1.25rem) / 1 var(--kopf);
		text-decoration: none;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		& > :global(svg) {
			height: 2.75rem;
		}
	}

	[aria-current] {
		background: var(--tafel);
		color: var(--auf-tafel);
	}

	.rechts {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 0.875rem;
		min-width: 0;
	}

	@media (width >= 1000px) {
		.rezepte {
			grid-template-columns: minmax(0, 20rem) minmax(0, 1fr);
			gap: clamp(1.5rem, 3vw, 3rem);
			padding-block: 1.5rem;
		}

		aside {
			position: sticky;
			top: 1.5rem;
			align-self: start;
		}

		.kopf {
			display: grid;
			justify-items: center;
			gap: 0.75rem;
		}

		.figurwahl {
			display: grid;
			justify-items: center;
			gap: 0.625rem;
			font-size: 1.375rem;

			& > :global(.figur) {
				height: clamp(10rem, 30dvh, 15rem);
			}
		}

		h1 {
			order: 0;
			margin: 0;
		}

		nav {
			grid-template-columns: 1fr 1fr;
			gap: 0.75rem;
			margin-top: 0.75rem;
		}

		nav a {
			gap: 0.5rem;
			padding: 0.75rem 0.25rem 0.875rem;
			border-radius: 1.75rem;

			& > :global(svg) {
				height: clamp(3.25rem, 8dvh, 4.5rem);
			}
		}
	}
</style>
