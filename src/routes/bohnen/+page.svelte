<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import Bohnenkarte from '#lib/bausteine/Bohnenkarte.svelte';
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import Zurueck from '#lib/bausteine/Zurueck.svelte';
	import { suchen } from '#lib/bohnenkatalog.remote.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';

	const FAECHER = [
		{ zustand: 'offen', titel: 'Offen' },
		{ zustand: 'im-schrank', titel: 'Im Schrank' },
		{ zustand: 'getrunken', titel: 'Schon getrunken' }
	] as const;

	const anfrage = suchen();
	let bohnen = $state.raw(await anfrage);
	let umgedrehte = $state<number>();

	const faecher = $derived(
		FAECHER.map((fach) => ({
			...fach,
			inhalt: bohnen.filter(({ zustand }) => zustand === fach.zustand)
		})).filter(({ inhalt }) => inhalt.length > 0)
	);

	afterNavigate(({ from, to }) => {
		if (from && from.route.id !== to?.route.id) void auffrischen();
		if (from && to?.url.hash) fokusZeigen(document.getElementById(to.url.hash.slice(1)));
	});

	function fokusZeigen(karte: HTMLElement | null) {
		karte?.blur();
		karte?.focus({ focusVisible: true, preventScroll: true });
	}

	async function auffrischen() {
		try {
			await anfrage.refresh();
			bohnen = anfrage.current ?? bohnen;
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
		}
	}
</script>

<svelte:head>
	<title>Bohnen · Bohnzo</title>
</svelte:head>

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'visible') void auffrischen();
	}}
/>

<div class="regal">
	<header>
		<Zurueck href="/">Start</Zurueck>
		<h1>Bohnen</h1>
		{#if bohnen.length > 0}
			<div class="rechts"><Knopf href="/bohnen/neu">Neue Bohne</Knopf></div>
		{/if}
	</header>

	{#each faecher as { zustand, titel, inhalt } (zustand)}
		<section aria-labelledby="fach-{zustand}">
			<h2 id="fach-{zustand}">{titel}</h2>
			<ul>
				{#each inhalt as bohne (bohne.id)}
					<li>
						<Bohnenkarte
							{bohne}
							umgedreht={bohne.id === umgedrehte}
							onumdrehen={(umgedreht) => {
								umgedrehte = umgedreht ? bohne.id : undefined;
							}}
						>
							{#snippet knoepfe()}
								<Knopf klein leise href="/bohnen/{bohne.id}">Bild</Knopf>
							{/snippet}
						</Bohnenkarte>
					</li>
				{/each}
			</ul>
		</section>
	{:else}
		<div class="leer">
			<p>Noch keine Bohne im Regal.</p>
			<Knopf href="/bohnen/neu">Neue Bohne</Knopf>
		</div>
	{/each}
</div>

<style>
	.regal {
		display: flex;
		flex-wrap: wrap;
		align-content: start;
		gap: 2rem 3.125rem;
		min-width: 0;
		padding: 1.5rem var(--rand) 4rem;
	}

	header {
		display: flex;
		flex: 1 0 100%;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem clamp(1rem, 0.2rem + 3.3vw, 3rem);
	}

	.rechts {
		margin-left: auto;
	}

	h2 {
		margin: 0 0 1rem;
		font: 700 clamp(1.625rem, 1.2rem + 1.7vw, 2.375rem) / 1 var(--kopf);
	}

	section {
		min-width: 0;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		width: 16rem;
	}

	.leer {
		display: grid;
		flex: 1;
		justify-items: center;
		gap: 1.5rem;
		padding-top: 4rem;
		text-align: center;
	}

	@media (width < 700px) {
		section,
		li {
			width: 100%;
		}
	}
</style>
