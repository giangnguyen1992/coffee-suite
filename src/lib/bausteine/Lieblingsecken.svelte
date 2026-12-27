<script lang="ts">
	import { lieblingseckenEintragen, neueLieblingsecken } from '#lib/gesehen.ts';
	import type { Masse } from '#lib/kartenlage.ts';
	import type { Flaeche } from '#lib/lieblingsflaeche.ts';
	import { uebergang } from '#lib/uebergang.svelte.ts';
	import { tropfenFallen } from './gleiten.ts';

	type Props = { flaechen: Flaeche[]; masse: Masse; kuerzel: string; ecken: number[][] };

	let { flaechen, masse, kuerzel, ecken }: Props = $props();

	const istVorn = () => document.visibilityState === 'visible';

	let istZuSehen = $state(istVorn());
	let fallende = $state.raw<(number | undefined)[]>([]);
	let wartende = $state.raw<(number | undefined)[]>([]);

	const kennungVon = ([erste]: number[]) => erste;

	$effect(neueFeiern);

	function neueFeiern() {
		if (!istZuSehen) return;
		const neue = neueLieblingsecken(kuerzel, ecken);
		wartende = uebergang.laeuft ? neue.map(kennungVon) : [];
		if (uebergang.laeuft) return;
		if (neue.length > 0 && lieblingseckenEintragen(kuerzel, neue)) fallende = neue.map(kennungVon);
	}

	function fallenLassen(ecke: HTMLElement) {
		const bewegungen = tropfenFallen(ecke);
		const landen = () => {
			fallende = [];
		};
		Promise.all(bewegungen.map(({ finished }) => finished)).then(landen, () => {});
		return () => bewegungen.forEach((bewegung) => bewegung.cancel());
	}
</script>

<svelte:document onvisibilitychange={() => (istZuSehen = istVorn())} />

{#each flaechen as { bohneIds, pfad, mitte, schild } (kennungVon(bohneIds))}
	{const faellt = $derived(fallende.includes(kennungVon(bohneIds)))}
	<div
		class={['ecke', { faellt, wartet: wartende.includes(kennungVon(bohneIds)) }]}
		style:--x="{mitte.x}px"
		style:--y="{mitte.y}px"
		{@attach faellt && fallenLassen}
	>
		<svg class="flaeche" viewBox="0 0 {masse.breite} {masse.hoehe}" aria-hidden="true">
			<path d={pfad} />
		</svg>
		{#if faellt}<i class="tropfen"></i>{/if}
		{#if schild}
			<strong
				class="schild"
				style:left="{schild.links}px"
				style:top="{schild.oben}px"
				style:width="{schild.rechts - schild.links}px"
				style:height="{schild.unten - schild.oben}px"
			>
				Lieblingsecke
			</strong>
		{/if}
	</div>
{/each}

<style>
	.ecke {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.wartet {
		opacity: 0;
	}

	.flaeche {
		position: absolute;
		width: 100%;
		height: 100%;
		overflow: visible;
		transform-origin: var(--x) var(--y);
	}

	path {
		fill: color-mix(in oklab, var(--haupt), transparent 45%);
		fill-rule: evenodd;
		stroke: var(--auf-tafel);
		stroke-width: 2.5;
		stroke-dasharray: 0.1 7;
		stroke-linecap: round;
	}

	.tropfen {
		position: absolute;
		top: var(--y);
		left: var(--x);
		z-index: 4;
		width: clamp(1.75rem, 1.4rem + 1.4vw, 2.75rem);
		aspect-ratio: 3 / 4;
		translate: -50% -100%;
		border: 0.1875rem solid var(--auf-tafel);
		border-radius: 50% / 66% 66% 34% 34%;
		background: var(--haupt);
		transform-origin: 50% 100%;
		opacity: 0;
	}

	.schild {
		position: absolute;
		z-index: 2;
		display: grid;
		place-items: center;
		container-type: size;
		border-radius: 0.75rem 0.75rem 0.75rem 0.25rem;
		background: var(--haupt);
		color: var(--auf-haupt);
		font: 700 clamp(0.875rem, 0.8rem + 0.4vw, 1.25rem) / 1 var(--kopf);
	}
</style>
