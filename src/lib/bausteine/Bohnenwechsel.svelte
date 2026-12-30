<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { beansInStock } from '#lib/beanCatalog.remote.ts';
	import type { FrischerStand } from '#lib/frischerStand.svelte.ts';
	import { packungswegErzeugen } from '#lib/packungsweg.svelte.ts';
	import Bohnensymbol from './Bohnensymbol.svelte';
	import Packungsfrage from './Packungsfrage.svelte';
	import Packungswahl from './Packungswahl.svelte';
	import Winkel from './Winkel.svelte';

	type Props = {
		frisch: FrischerStand<Awaited<ReturnType<typeof beansInStock>>>;
		offene: { name: string }[];
		ongeschlossen: () => void;
	};

	let { frisch, offene, ongeschlossen }: Props = $props();

	let name: HTMLButtonElement;
	let wahl = $state<Packungswahl>();
	let waehlt = $state(false);
	let warOffen = false;

	const weg = packungswegErzeugen({
		frisch: untrack(() => frisch),
		onerledigt: () => void fertigWaehlen(),
		fokusRetten: () => (wahl ? wahl.fokusRetten() : name.focus())
	});
	const offen = $derived.by(() => {
		const namen = offene.map((bohne) => bohne.name);
		if (namen.length === 0) return 'Keine Bohne offen';
		return namen.length > 2 ? `${namen.length} Bohnen offen` : namen.join(' und ');
	});

	$effect(schliessenMelden);

	function schliessenMelden() {
		const istOffen = waehlt || weg.stand.status !== 'ruht';
		if (warOffen && !istOffen) ongeschlossen();
		warOffen = istOffen;
	}

	async function fertigWaehlen() {
		waehlt = false;
		await tick();
		name.focus();
	}
</script>

<button
	type="button"
	onclick={() => {
		waehlt = true;
		void frisch.auffrischen();
	}}
	{@attach (element: HTMLButtonElement) => {
		name = element;
	}}
>
	<Bohnensymbol />
	<span>{offen}</span>
	<Winkel unten />
</button>

{#if waehlt}
	<Packungswahl
		bind:this={wahl}
		bohnen={frisch.stand.beans}
		gesperrt={weg.laeuft}
		aufmachen={(bohne) => weg.antippen('aufmachen', bohne)}
		onclose={() => {
			waehlt = false;
		}}
	/>
{/if}
<Packungsfrage {weg} />

<style>
	button {
		display: flex;
		align-items: center;
		gap: 0.375em;
		min-width: 0;
		min-height: 3rem;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: 600 clamp(1.25rem, 1.05rem + 0.8vw, 2rem) / 1.1 var(--kopf);
		text-align: left;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	span {
		min-width: 0;
		hyphens: auto;
		overflow-wrap: anywhere;
	}

	@media (width >= 700px) {
		button {
			margin-left: auto;
		}
	}
</style>
