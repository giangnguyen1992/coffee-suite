<script lang="ts">
	import { tick } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import Bohnenkarte from '#lib/bausteine/Bohnenkarte.svelte';
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import Packungsfrage from '#lib/bausteine/Packungsfrage.svelte';
	import Packungsknoepfe from '#lib/bausteine/Packungsknoepfe.svelte';
	import Zurueck from '#lib/bausteine/Zurueck.svelte';
	import { suchen } from '#lib/bohnenkatalog.remote.ts';
	import { frischHalten, karteFokussieren } from '#lib/frischerStand.svelte.ts';
	import { packungswegErzeugen } from '#lib/packungsweg.svelte.ts';

	const FAECHER = [
		{ zustand: 'offen', titel: 'Offen' },
		{ zustand: 'im-schrank', titel: 'Im Schrank' },
		{ zustand: 'getrunken', titel: 'Schon getrunken' }
	] as const;

	const anfrage = suchen();
	const frisch = frischHalten(anfrage, await anfrage);
	const bohnen = $derived(frisch.stand.bohnen);
	let umgedrehte = $state<number>();
	let ueberschrift: HTMLHeadingElement;
	const weg = packungswegErzeugen({
		frisch,
		onerledigt: (bohneId) => void vornZeigen(bohneId),
		fokusRetten(bohneId) {
			karteFokussieren(bohneId);
			if (document.activeElement === document.body) ueberschrift.focus();
		}
	});

	const faecher = $derived(
		FAECHER.map((fach) => ({
			...fach,
			inhalt: bohnen.filter(({ zustand }) => zustand === fach.zustand)
		})).filter(({ inhalt }) => inhalt.length > 0)
	);

	afterNavigate(({ from, to }) => {
		if (from && from.route.id !== to?.route.id) void frisch.auffrischen();
		if (from && to?.url.hash) fokusZeigen(to.url.hash.slice(1), { preventScroll: true });
	});

	function fokusZeigen(id: string, optionen?: FocusOptions) {
		const karte = document.getElementById(id);
		karte?.blur();
		karte?.focus({ focusVisible: true, ...optionen });
	}

	async function vornZeigen(bohneId: number) {
		if (umgedrehte === bohneId) umgedrehte = undefined;
		await tick();
		fokusZeigen(`bohne-${bohneId}`);
	}
</script>

<svelte:head>
	<title>Bohnen · Bohnzo</title>
</svelte:head>

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'visible') void frisch.auffrischen();
	}}
/>

<div class="regal">
	<header>
		<Zurueck href="/">Start</Zurueck>
		<h1
			tabindex="-1"
			{@attach (element: HTMLHeadingElement) => {
				ueberschrift = element;
			}}
		>
			Bohnen
		</h1>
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
								<Packungsknoepfe {bohne} {weg} />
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

<Packungsfrage {weg} />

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

	h1:focus {
		outline: none;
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
