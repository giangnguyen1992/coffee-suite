<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Figur, Stimmung } from '#lib/figuren.ts';
	import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';
	import FigurGesicht from './FigurGesicht.svelte';
	import FigurKoerper from './FigurKoerper.svelte';
	import { lageLesen, wechselSpielen, type Wechsel } from './figurwechsel';

	type Props = { figur: Figur | Getraenk; stimmung?: Stimmung; gleit?: string; still?: boolean };

	let { figur, stimmung = 'wartet', gleit, still = false }: Props = $props();

	const uid = $props.id();
	const takt = Number(uid.replace(/\D/g, ''));

	let bild: SVGSVGElement;
	let gezeigt = untrack(() => stimmung);
	let wechsel: Wechsel | undefined;
	let laufend: Animation[] = [];

	let zuletztWach = $state<Stimmung>('wartet');
	const wachesGesicht = $derived(
		stimmung !== 'schlaeft' ? stimmung : zuletztWach === 'sieg' ? 'wartet' : zuletztWach
	);

	$effect.pre(wechselVorbereiten);
	$effect(wechselZeigen);

	function wechselVorbereiten() {
		if (stimmung === gezeigt) return;
		wechsel =
			still || prefersReducedMotion.current
				? undefined
				: { von: gezeigt, nach: stimmung, lage: lageLesen(bild) };
		gezeigt = stimmung;
	}

	function wechselZeigen() {
		if (stimmung !== 'schlaeft') zuletztWach = stimmung;
		for (const animation of laufend) animation.cancel();
		laufend = wechsel ? wechselSpielen(bild, wechsel) : [];
		wechsel = undefined;
	}
</script>

<svg
	class={['figur', stimmung, { still }]}
	viewBox="0 0 220 236"
	aria-hidden="true"
	data-gleit={gleit}
	style:--takt={takt}
	{@attach (svg: SVGSVGElement) => {
		bild = svg;
	}}
>
	<g class="feder">
		<g class="haltung">
			<FigurKoerper {figur} jubelt={stimmung === 'sieg'}>
				<g class="wach"><FigurGesicht stimmung={wachesGesicht} /></g>
				{#if stimmung === 'schlaeft'}
					<g class="traum"><FigurGesicht {stimmung} /></g>
				{/if}
			</FigurKoerper>
		</g>
	</g>
</svg>

<style>
	.figur {
		position: relative;
		display: block;
		transform-origin: 50% 100%;
		overflow: visible;
		pointer-events: none;
	}

	.feder,
	.haltung {
		transform-box: view-box;
		transform-origin: 50% 97%;
	}

	.schlaeft .wach {
		opacity: 0;
	}

	.pech .haltung {
		transform: rotate(-12deg) scale(1.06, 0.9);
	}

	@media (prefers-reduced-motion: no-preference) {
		.haltung {
			animation: 0s calc(var(--takt) * -2s) infinite ease-in-out;
		}

		.wartet .haltung {
			animation-name: atmen;
			animation-duration: 5.2s;
		}

		.laeuft .haltung {
			animation-name: schaukeln;
			animation-duration: 3.2s;
		}

		.fragt .haltung {
			animation-name: neigen;
			animation-duration: 3.6s;
		}

		.sieg .haltung {
			animation: huepfen 0.7s 0.35s 3 cubic-bezier(0.3, 0.6, 0.4, 1);
		}

		.schlaeft .haltung {
			animation-name: atmen;
			animation-duration: 6.6s;
		}

		.still :is(.haltung, :global(.lid)) {
			animation: none;
		}
	}

	@keyframes atmen {
		0%,
		100% {
			transform: none;
		}
		50% {
			transform: scale(1.03, 0.97);
		}
	}

	@keyframes schaukeln {
		0%,
		100% {
			transform: none;
		}
		25% {
			transform: rotate(-7deg) translateY(-4px);
		}
		75% {
			transform: rotate(7deg) translateY(-4px);
		}
	}

	@keyframes neigen {
		0%,
		100% {
			transform: none;
		}
		30% {
			transform: rotate(-4deg);
		}
		75% {
			transform: rotate(7deg);
		}
	}

	@keyframes huepfen {
		0%,
		100% {
			transform: none;
		}
		12% {
			transform: scale(1.07, 0.92);
		}
		50% {
			transform: translateY(-26px) scale(0.97, 1.05);
		}
		88% {
			transform: scale(1.05, 0.95);
		}
	}
</style>
