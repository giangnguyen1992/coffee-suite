<script lang="ts">
	import { onDestroy, tick, untrack } from 'svelte';
	import { on } from 'svelte/events';
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import { ALLE, landmomenteErzeugen } from '#lib/albummomente.svelte.ts';
	import Katalogkopf from '#lib/bausteine/Katalogkopf.svelte';
	import Landtafel from '#lib/bausteine/Landtafel.svelte';
	import type { Auftritt } from '#lib/bausteine/Postkarte.svelte';
	import Weltkarte from '#lib/bausteine/Weltkarte.svelte';
	import Zaehler from '#lib/bausteine/Zaehler.svelte';
	import { weltkarte } from '#lib/bohnenkatalog.remote.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { herkunftsanker } from '#lib/herkunftsanker.ts';
	import { kartenflugErzeugen, nachDemBild, TREIBGUT } from '#lib/kartenflug.svelte.ts';
	import { ERDTEILE, landname } from '#lib/laender.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import type { Ort } from '#lib/server/bohnenkatalog/index.ts';
	import type { PageProps } from './$types';

	const TREIBSTELLE = {
		stelle: { x: 412, y: 357 },
		kasten: { links: 382, oben: 327, rechts: 442, unten: 377 },
		anbauregionen: []
	};
	const MOMENTDAUER = 2100;
	const WELT_ANSEHEN = 350;

	let { data }: PageProps = $props();

	const anfrage = weltkarte();
	const frisch = frischHalten(anfrage, await anfrage);
	let kopf: Katalogkopf;
	let tafel = $state<Landtafel>();
	let istAngekommen = $state(false);
	let sindTuetenDa = $state(!navigating.to);
	let probe = $state.raw<Ort>();
	let adresseSteht = true;
	let wartenBeenden: (() => void) | undefined;

	const istGesammelt = ({ bohnen }: Ort) => bohnen.length > 0;
	const istOffen = ({ bohnen }: Ort) => bohnen[0]?.zustand === 'offen';

	const laender = $derived(frisch.stand.orte);
	const orte = $derived.by((): Ort[] => {
		const { treibgut, floesse } = frisch.stand;
		if (treibgut.length === 0) return [...laender, ...floesse];
		const treibend = { land: TREIBGUT, erdteil: null, flaeche: null, bohnen: treibgut };
		return [...laender, ...floesse, { ...treibend, ...TREIBSTELLE }];
	});
	const gesammelt = $derived(laender.filter(istGesammelt).length);
	const erdteile = $derived(
		ERDTEILE.map((erdteil) => ({
			erdteil,
			gesammelt: laender.filter((ort) => ort.erdteil === erdteil && istGesammelt(ort)).length
		}))
	);
	const anfang = untrack(() => {
		const { floesse } = frisch.stand;
		return (
			laender.find(istOffen) ??
			floesse.find(istOffen) ??
			(gesammelt === 0 ? floesse[0] : undefined) ??
			laender.find(({ land }) => land === 'ET')
		);
	});

	const flug = kartenflugErzeugen(
		() => orte,
		anfang?.land ?? 'ET',
		(land) => data.postkarten[land] !== undefined
	);
	const offener = $derived(orte.find(({ land }) => land === flug.offen));
	const momente = landmomenteErzeugen(
		{ feier: 'weltkarte', dauer: MOMENTDAUER, abstand: MOMENTDAUER },
		() => ({
			plaetze: laender,
			darfFeiern: (land) =>
				istAngekommen &&
				sindTuetenDa &&
				!navigating.to &&
				!flug.istUnterwegs &&
				(flug.offen === undefined || flug.offen === land) &&
				flug.istImBild(land)
		})
	);

	const auftritt = $derived.by((): Auftritt => {
		const wartetFeier = offener && momente.von(offener.land) === 'wartet';
		if (wartetFeier || momente.laeuft) return 'liegt';
		return flug.istUnterwegs ? 'wartet' : 'fliegt';
	});

	$effect(adresseFolgen);
	$effect(verschwundenesSchliessen);
	$effect(inRuheVorwaermen);
	$effect(tuetenNachreichen);
	$effect(adresseUndEscapeFolgen);
	beiRueckkehr(() => void auffrischen());
	onDestroy(angleichenAbbrechen);

	beforeNavigate(angleichenAbbrechen);
	afterNavigate(({ from, to }) => {
		if (from && from.route.id !== to?.route.id) void auffrischen();
	});

	const nennen = (land: string) => (land === TREIBGUT ? 'Woher?' : landname(land));

	function adresseFolgen() {
		const { hash } = page.url;
		if (!navigating.to && adresseSteht) return untrack(() => ankerFolgen(hash));
	}

	function adresseUndEscapeFolgen() {
		const abmelden = [
			on(window, 'hashchange', () => {
				if (istAngekommen) ankerFolgen(location.hash);
			}),
			on(window, 'keydown', ({ key }) => {
				if (key === 'Escape') void schliessen();
			})
		];
		return () => abmelden.forEach((einen) => einen());
	}

	function ankerFolgen(anker: string) {
		const genannter = orte.find(({ land }) => ankerVon(land) === anker)?.land;
		if (istAngekommen) {
			if (genannter === flug.offen) return;
			if (genannter) flug.fliegen({ art: 'ort', land: genannter });
			else zurWelt(flug.offen);
			return;
		}
		const neues = momente.erstesNeues;
		momente.gezeigt();
		if (!genannter) {
			if (neues) flug.zeigen(neues);
			istAngekommen = true;
			return;
		}
		const abflug = setTimeout(() => {
			if (istAngekommen) return;
			istAngekommen = true;
			flug.fliegen({ art: 'ort', land: genannter });
		}, WELT_ANSEHEN);
		return () => clearTimeout(abflug);
	}

	function ankerVon(land: string): string {
		return land === TREIBGUT ? '#treibgut' : herkunftsanker(land);
	}

	function adresseAngleichen() {
		angleichenAbbrechen();
		if (navigating.to) return adresseSetzen();
		adresseSteht = false;
		wartenBeenden = nachDemBild(adresseSetzen);
	}

	function adresseSetzen() {
		adresseSteht = true;
		const anker = flug.offen ? ankerVon(flug.offen) : '';
		void goto(page.url.pathname + anker, { replace: true, reset: false });
	}

	function angleichenAbbrechen() {
		wartenBeenden?.();
		adresseSteht = true;
	}

	function oeffnen(land: string) {
		istAngekommen = true;
		flug.fliegen({ art: 'ort', land });
		adresseAngleichen();
	}

	function zurWelt(land: string | undefined) {
		flug.fliegen({ art: 'welt', mitte: land ?? 'ET' });
	}

	async function schliessen() {
		const land = flug.offen;
		if (!land) return;
		zurWelt(land);
		adresseAngleichen();
		await tick();
		document.querySelector<HTMLElement>(`:is(button, [role])[data-land="${land}"]`)?.focus();
	}

	function verschwundenesSchliessen() {
		if (!flug.hatLandVerloren) return;
		untrack(() => zurWelt(anfang?.land));
		adresseAngleichen();
		kopf.fokussieren();
	}

	function tuetenNachreichen() {
		return nachDemBild(() => (sindTuetenDa = true));
	}

	function inRuheVorwaermen() {
		const vorwaermen = () => untrack(() => void tafelProben());
		if (!('requestIdleCallback' in window)) {
			const wecker = setTimeout(vorwaermen);
			return () => clearTimeout(wecker);
		}
		const ruhe = requestIdleCallback(vorwaermen);
		return () => cancelIdleCallback(ruhe);
	}

	async function tafelProben() {
		if (!anfang || flug.offen) return;
		probe = { ...anfang, bohnen: anfang.bohnen.map((bohne) => ({ ...bohne, bildVom: null })) };
		await tick();
		probe = undefined;
	}

	async function auffrischen() {
		const hatteFokus = document.activeElement !== document.body;
		await frisch.auffrischen();
		await tick();
		if (!hatteFokus || document.activeElement !== document.body) return;
		if (tafel) tafel.fokussieren();
		else kopf.fokussieren();
	}
</script>

<svelte:head>
	<title>Weltkarte · Bohnzo</title>
</svelte:head>

<div class="seite">
	<div class="kopf">
		<Katalogkopf bind:this={kopf}>
			{#snippet rechts()}
				<p>
					<b><Zaehler zahl={gesammelt} sprung={momente.sprung(ALLE)} /></b>
					von {laender.length} Ländern
				</p>
			{/snippet}
		</Katalogkopf>
	</div>
	<div class="feld" {@attach flug.vermessen}>
		<Weltkarte
			landmasse={data.landmasse}
			figuren={data.figuren}
			{orte}
			{anfang}
			{flug}
			{momente}
			{sindTuetenDa}
			{nennen}
			onoeffnen={oeffnen}
		/>
	</div>
	{#if probe}
		<div class="probe" inert>
			<Landtafel
				ort={probe}
				postkarte={data.postkarten[probe.land]}
				auftritt="liegt"
				titelId="landtafel-probe"
				onspringen={oeffnen}
				onschliessen={() => void schliessen()}
			/>
		</div>
	{/if}
	{#if offener}
		<Landtafel
			bind:this={tafel}
			ort={offener}
			postkarte={data.postkarten[offener.land]}
			{auftritt}
			onspringen={oeffnen}
			onschliessen={() => void schliessen()}
		/>
	{:else}
		<nav aria-label="Erdteile">
			{#each erdteile as { erdteil, gesammelt } (erdteil)}
				<button type="button" onclick={() => flug.fliegen({ art: 'erdteil', erdteil })}>
					{erdteil.split(' ')[0]} <b>{gesammelt}</b>
				</button>
			{/each}
		</nav>
	{/if}
</div>

<style>
	.seite {
		display: grid;
		grid-template: auto minmax(0, 1fr) / minmax(0, 1fr);
		height: 100dvh;
		overflow: clip;
	}

	.kopf {
		--zaehler-ab: 1.4s;
		z-index: 1;
		padding: 1.5rem var(--rand) 0.75rem;
		background: linear-gradient(color-mix(in srgb, var(--grund), transparent 25%) 70%, transparent);
		pointer-events: none;

		& :global(a) {
			pointer-events: auto;
		}
	}

	p b {
		font: 700 1.6em / 1 var(--kopf);
	}

	.feld {
		position: relative;
		grid-area: 2 / 1;
		container-type: size;
	}

	.probe {
		position: absolute;
		visibility: hidden;
		contain: strict;
	}

	.seite > :global(aside) {
		z-index: 2;
		grid-area: 2 / 1;
		place-self: start end;
	}

	nav {
		z-index: 1;
		display: none;
	}

	@media (width < 700px) {
		.seite > :global(aside) {
			place-self: end;
		}

		nav {
			display: flex;
			grid-area: 2 / 1;
			align-self: end;
			gap: 0.5rem;
			padding: 0 0.75rem 1rem;
			pointer-events: none;
		}

		nav button {
			flex: 1;
			min-height: 3rem;
			padding: 0;
			border: 0;
			border-radius: 3rem;
			background: var(--band);
			color: var(--auf-band);
			font: 800 1.0625rem / 1 var(--text);
			cursor: pointer;
			pointer-events: auto;
			touch-action: manipulation;

			& b {
				margin-left: 0.25rem;
				color: var(--haupt);
			}
		}
	}
</style>
