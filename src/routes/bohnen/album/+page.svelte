<script lang="ts">
	import { tick } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { ALLE, albummomenteErzeugen, istRuhig } from '#lib/albummomente.svelte.ts';
	import Albumplatz from '#lib/bausteine/Albumplatz.svelte';
	import Katalogkopf from '#lib/bausteine/Katalogkopf.svelte';
	import Landbohnen from '#lib/bausteine/Landbohnen.svelte';
	import Zaehler from '#lib/bausteine/Zaehler.svelte';
	import { album } from '#lib/bohnenkatalog.remote.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { ERDTEILE, landname } from '#lib/laender.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import type { Platz } from '#lib/server/bohnenkatalog/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const anfrage = album();
	const frisch = frischHalten(anfrage, await anfrage);
	let kopf: Katalogkopf;
	let angetippt = $state<string>();
	let kommtGeradeAn = true;

	const istGesammelt = ({ bohnen }: Platz) => bohnen.length > 0;
	const istZuOeffnen = (platz: Platz) =>
		istGesammelt(platz) || data.postkarten[platz.land] !== undefined;

	const plaetze = $derived(frisch.stand.plaetze);
	const geoeffnet = $derived(
		plaetze.find((platz) => platz.land === angetippt && istZuOeffnen(platz))
	);
	const tafeln = $derived(
		[...ERDTEILE, null]
			.map((erdteil) => {
				const eigene = plaetze.filter((platz) => platz.erdteil === erdteil);
				const gesammelte = eigene.filter(istGesammelt);
				const fehlende = eigene.filter((platz) => !istGesammelt(platz));
				return {
					erdteil,
					plaetze: [...gesammelte, ...fehlende],
					gesammelt: gesammelte.length
				};
			})
			.filter((tafel) => tafel.plaetze.length > 0)
	);
	const gesammelt = $derived(tafeln.reduce((summe, tafel) => summe + tafel.gesammelt, 0));
	const istFrei = $derived(!navigating.to && !geoeffnet);
	const momente = albummomenteErzeugen(() => ({ plaetze, istFrei }));

	$effect(zumErstenNeuenRollen);
	$effect(leeresLandSchliessen);
	beiRueckkehr(() => void auffrischen());

	afterNavigate(({ from, to }) => {
		if (from && from.route.id !== to?.route.id) void auffrischen();
	});

	function zumErstenNeuenRollen() {
		const neues = momente.erstesNeues;
		if (!istFrei) return;
		const nenntDieAdresseEins = document.getElementById(page.url.hash.slice(1)) !== null;
		const rolltSchonDorthin = kommtGeradeAn && nenntDieAdresseEins;
		kommtGeradeAn = false;
		if (!neues) return;
		momente.gezeigt();
		const platz = document.getElementById(`land-${neues}`);
		if (!platz || rolltSchonDorthin) return;
		const { top, bottom } = platz.getBoundingClientRect();
		if (top >= 0 && bottom <= innerHeight) return;
		platz.scrollIntoView({ block: 'center', behavior: istRuhig() ? 'instant' : 'smooth' });
	}

	function leeresLandSchliessen() {
		if (angetippt && !geoeffnet) void schliessen(angetippt);
	}

	async function schliessen(land: string) {
		angetippt = undefined;
		await tick();
		stickerFokussieren(`land-${land}`);
	}

	async function auffrischen() {
		const platz = document.activeElement?.closest('[id^="land-"]')?.id;
		await frisch.auffrischen();
		await tick();
		if (platz && document.activeElement === document.body) stickerFokussieren(platz);
	}

	function stickerFokussieren(platz: string) {
		const sticker = document.querySelector<HTMLElement>(`#${platz} button`);
		if (sticker) sticker.focus();
		else kopf.fokussieren();
	}
</script>

<svelte:head>
	<title>Album · Bohnzo</title>
</svelte:head>

<div class={['seite', { 'eine-buehne': momente.laeuft }]}>
	<Katalogkopf bind:this={kopf}>
		{#snippet rechts()}
			<p>
				<b><Zaehler zahl={gesammelt} sprung={momente.sprung(ALLE)} /></b>
				von {plaetze.length} Ländern
			</p>
		{/snippet}
	</Katalogkopf>

	{#each tafeln as tafel, i (tafel.erdteil)}
		<section aria-labelledby="tafel-{i}">
			<h2 id="tafel-{i}">
				{tafel.erdteil ?? 'Weitere Länder'}
				<small>
					<Zaehler zahl={tafel.gesammelt} sprung={momente.sprung(tafel.erdteil)} />
					{#if tafel.erdteil}von {tafel.plaetze.length}{/if}
				</small>
			</h2>
			<ul>
				{#each tafel.plaetze as platz (platz.land)}
					<Albumplatz
						{platz}
						moment={momente.von(platz.land)}
						beobachten={momente.beobachten}
						onoeffnen={istZuOeffnen(platz) ? () => (angetippt = platz.land) : undefined}
					/>
				{/each}
			</ul>
		</section>
	{/each}

	{#if geoeffnet}
		{const { land, umriss, bohnen } = $derived(geoeffnet)}
		{const postkarte = $derived(data.postkarten[land])}
		<Landbohnen
			name={landname(land)}
			{bohnen}
			postkarte={postkarte && { ...postkarte, umriss: postkarte.umriss ?? umriss }}
			auftritt={momente.von(land) === 'wartet' || momente.laeuft ? 'liegt' : 'fliegt'}
			onclose={() => schliessen(land)}
		/>
	{/if}
</div>

<style>
	.seite {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: clamp(1rem, 0.6rem + 1.6vw, 2rem);
		min-width: 0;
		padding: 1.5rem var(--rand) 4rem;
		overflow-x: clip;
	}

	.eine-buehne :global(:not(.laeuft) > button .lid) {
		animation: none;
	}

	p b {
		font: 700 1.6em / 1 var(--kopf);
	}

	section {
		padding: clamp(1rem, 0.6rem + 1.6vw, 1.625rem) clamp(0.75rem, 0.3rem + 1.8vw, 1.875rem) 2rem;
		border-radius: clamp(1.625rem, 1.3rem + 1.2vw, 2.5rem);
		background: var(--tafel);
		color: var(--auf-tafel);
	}

	h2 {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0 1rem;
		margin: 0 0 1.25rem;
		font: 700 clamp(1.625rem, 1.2rem + 1.7vw, 2.375rem) / 1 var(--kopf);
	}

	small {
		font: 700 clamp(1rem, 0.8rem + 0.7vw, 1.375rem) / 1.2 var(--text);
	}

	ul {
		--breite: 6.25rem;
		--schrift: 0.9375rem;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr));
		gap: 1.25rem 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	@media (width >= 700px) {
		ul {
			--breite: 9.375rem;
			--schrift: 1.375rem;
			grid-template-columns: repeat(auto-fill, minmax(10.375rem, 1fr));
			gap: 1.75rem 0.875rem;
		}
	}
</style>
