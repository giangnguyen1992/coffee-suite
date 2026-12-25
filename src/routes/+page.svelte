<script lang="ts">
	import { tick } from 'svelte';
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import Auswahl from '#lib/bausteine/Auswahl.svelte';
	import Bohnensymbol from '#lib/bausteine/Bohnensymbol.svelte';
	import Bohnenwechsel from '#lib/bausteine/Bohnenwechsel.svelte';
	import Buehne from '#lib/bausteine/Buehne.svelte';
	import FigurBild from '#lib/bausteine/Figur.svelte';
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import Zurueck from '#lib/bausteine/Zurueck.svelte';
	import { vorraetige } from '#lib/bohnenkatalog.remote.ts';
	import type { Figur } from '#lib/figuren.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import { figurWaehlen, ueberblick } from '#lib/rezeptbuch.remote.ts';

	const anfrage = ueberblick();
	const bohnenanfrage = vorraetige();
	const [ersterStand, ersteBohnen] = await Promise.all([anfrage, bohnenanfrage]);
	let stand = $state.raw(ersterStand);
	const bohnen = frischHalten(bohnenanfrage, ersteBohnen);
	const personen = $derived(stand.personen);
	let suchend = $state<string>();
	let begruessung: HTMLHeadingElement | undefined;

	const gewaehlt = $derived(
		personen.find(({ kuerzel, figur }) => figur && kuerzel === page.url.searchParams.get('person'))
	);
	const sucht = $derived(personen.find(({ kuerzel }) => kuerzel === suchend));

	$effect(juengerenStandUebernehmen);

	beforeNavigate(auswahlSchliessen);
	afterNavigate(({ from, to }) => {
		if (from && from.route.id !== to?.route.id) void auffrischen();
	});

	async function auffrischen(): Promise<boolean> {
		void bohnen.auffrischen();
		try {
			await anfrage.refresh();
			juengerenStandUebernehmen();
			return true;
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
			return false;
		}
	}

	async function waehlen(kuerzel: string, figur: Figur) {
		try {
			const urteil = await figurWaehlen({ kuerzel, figur });
			juengerenStandUebernehmen();
			return urteil;
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
			const istFrisch = await auffrischen();
			const gehoertIhr = personen.some((p) => p.kuerzel === kuerzel && p.figur === figur);
			return istFrisch && gehoertIhr ? 'gewaehlt' : 'keine-antwort';
		}
	}

	function juengerenStandUebernehmen() {
		const neuer = anfrage.current;
		if (!neuer || neuer.gelesenUm <= stand.gelesenUm) return;
		const fokussiert = document.activeElement?.closest<HTMLElement>('.mensch')?.dataset.kuerzel;
		stand = neuer;
		void fokusHalten(fokussiert);
	}

	async function fokusHalten(kuerzel: string | undefined) {
		await tick();
		if (!kuerzel || document.activeElement !== document.body) return;
		document.querySelector<HTMLElement>(`.mensch[data-kuerzel="${kuerzel}"]`)?.focus();
	}

	function auswahlOeffnen(kuerzel: string) {
		suchend = kuerzel;
		void auffrischen();
	}

	function auswahlSchliessen() {
		suchend = undefined;
	}

	async function begruessen(kuerzel: string) {
		if (page.url.searchParams.get('person') !== kuerzel) await goto(adresse(kuerzel));
		await tick();
		if (document.activeElement === document.body) begruessung?.focus();
	}

	const adresse = (kuerzel: string) => `/?person=${kuerzel}`;
</script>

<svelte:head>
	<title>Bohnzo</title>
</svelte:head>

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'visible') void auffrischen();
	}}
/>

<Buehne>
	{#snippet grund()}
		<div class={['start', { gewaehlt }]}>
			<header>
				{#if gewaehlt}
					<Zurueck href="/">Start</Zurueck>
					<h1
						tabindex="-1"
						{@attach (element: HTMLHeadingElement) => {
							begruessung = element;
						}}
					>
						Hallo, {gewaehlt.name}!
					</h1>
				{:else}
					<h1>Wer hat Durst?</h1>
					<Bohnenwechsel frisch={bohnen} />
				{/if}
			</header>
			<div class="leute">
				{#if gewaehlt?.figur}
					{const kuerzel = $derived(gewaehlt.kuerzel)}
					<button
						class="mensch"
						type="button"
						data-kuerzel={kuerzel}
						onclick={() => auswahlOeffnen(kuerzel)}
					>
						<FigurBild figur={gewaehlt.figur} />
						<span class="aendern">Figur ändern</span>
					</button>
				{:else}
					{#each personen as { kuerzel, name, figur } (kuerzel)}
						{#if figur}
							<a class="mensch" data-kuerzel={kuerzel} href={adresse(kuerzel)}>
								<FigurBild {figur} />
								<span>{name}</span>
							</a>
						{:else}
							<button
								class="mensch"
								type="button"
								data-kuerzel={kuerzel}
								onclick={() => auswahlOeffnen(kuerzel)}
							>
								{@render umriss()}
								<span>{name}</span>
							</button>
						{/if}
					{/each}
				{/if}
			</div>
		</div>
	{/snippet}

	{#snippet band()}
		{#if !gewaehlt}
			<div class="ansage">
				<p>Tipp deine Figur an</p>
				<Knopf href="/bohnen" leise>
					<span class="mit-symbol">
						<Bohnensymbol />
						Bohnen
					</span>
				</Knopf>
			</div>
		{/if}
	{/snippet}
</Buehne>

{#if sucht}
	{#key sucht.kuerzel}
		<Auswahl
			person={sucht}
			{personen}
			waehlen={(figur) => waehlen(sucht.kuerzel, figur)}
			ongewaehlt={() => begruessen(sucht.kuerzel)}
			onclose={auswahlSchliessen}
		/>
	{/key}
{/if}

{#snippet umriss()}
	<svg class="umriss" viewBox="0 0 220 236" aria-hidden="true">
		<ellipse cx="110" cy="128" rx="82" ry="96" stroke-dasharray="8 20" />
		<path d="M82 104a28 28 0 1 1 42 24q-14 9 -14 26M110 180v0.1" />
	</svg>
{/snippet}

<style>
	.start {
		--schild: clamp(3rem, 2.3rem + 2.8vw, 4.5rem);
		display: grid;
		grid-template-rows: auto 1fr;
		place-self: stretch;
		min-width: 0;
		gap: 1.5rem;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem clamp(1rem, 0.2rem + 3.3vw, 3rem);
	}

	h1:focus {
		outline: none;
	}

	@media (width < 700px) {
		.start:not(.gewaehlt) h1 {
			flex-basis: 100%;
		}
	}

	.leute {
		--hoehe: clamp(8rem, min(42vw, 34dvh), 20rem);
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: end;
		justify-items: center;
		margin-bottom: calc(-1.5rem - var(--schild));
	}

	.gewaehlt .leute {
		--hoehe: clamp(8rem, min(75vw, 40dvh), 24rem);
		grid-template-columns: 1fr;
	}

	.mensch {
		display: grid;
		grid-template-rows: var(--hoehe) var(--schild);
		justify-items: center;
		align-items: center;
		padding: 0;
		border: 0;
		border-radius: 2rem;
		background: none;
		color: var(--auf-boden);
		font: 700 clamp(1.625rem, 1.2rem + 1.7vw, 2.75rem) / 1 var(--kopf);
		text-decoration: none;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		& > :global(svg) {
			height: 100%;
		}
	}

	.umriss {
		fill: none;
		stroke: var(--tinte);
		stroke-width: 11;
		stroke-linecap: round;
		stroke-linejoin: round;
		pointer-events: none;

		& path {
			stroke-width: 15;
		}
	}

	.ansage {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		text-wrap: balance;
	}

	.mit-symbol {
		display: flex;
		align-items: center;
		gap: 0.375em;
	}

	.aendern {
		padding: 0.5rem 1.375rem 0.625rem;
		border-radius: 3rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		font-size: clamp(1.25rem, 1.05rem + 0.8vw, 1.875rem);
	}
</style>
