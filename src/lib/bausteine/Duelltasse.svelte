<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Stimmung } from '#lib/figuren.ts';
	import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';
	import Gefaess from './Gefaess.svelte';
	import Gesicht from './Gesicht.svelte';
	import { lageLesen, wechselSpielen, type Wechsel } from './tassenwechsel';

	type Props = { getraenk: Getraenk; stimmung?: Stimmung };

	let { getraenk, stimmung = 'wartet' }: Props = $props();

	const BAUTEN: Record<Getraenk, { hoehe: number; gesicht: string }> = {
		milchgetraenk: { hoehe: 20, gesicht: '101 136' },
		espresso: { hoehe: 36, gesicht: '98 150' }
	};

	const uid = $props.id();
	const takt = Number(uid.replace(/\D/g, ''));
	const { hoehe, gesicht } = $derived(BAUTEN[getraenk]);

	let bild: SVGSVGElement;
	let gezeigt: Stimmung | undefined;
	let wechsel: Wechsel | undefined;
	let laufend: Animation[] = [];

	let zuletztWach = $state<Stimmung>('wartet');
	const wachesGesicht = $derived(
		stimmung !== 'schlaeft' ? stimmung : zuletztWach === 'sieg' ? 'wartet' : zuletztWach
	);

	$effect.pre(wechselVorbereiten);
	$effect(wechselZeigen);

	function wechselVorbereiten() {
		const nach = stimmung;
		if (gezeigt === undefined || nach === gezeigt) return;
		wechsel = prefersReducedMotion.current
			? undefined
			: { von: gezeigt, nach, lage: lageLesen(bild) };
	}

	function wechselZeigen() {
		if (stimmung !== 'schlaeft') zuletztWach = stimmung;
		for (const animation of laufend) animation.cancel();
		laufend = wechsel ? wechselSpielen(bild, wechsel) : [];
		wechsel = undefined;
		gezeigt = stimmung;
	}
</script>

<svg
	class={['duelltasse', stimmung]}
	viewBox="0 0 220 236"
	aria-hidden="true"
	style:--takt={takt}
	{@attach (svg: SVGSVGElement) => {
		bild = svg;
	}}
>
	<g class="feder">
		<g class="haltung">
			<g class="koerper">
				<path class="bein" d="M82 190V228h-14M128 190V228h14" />
				<g transform="translate(0 {hoehe})"><Gefaess {getraenk} /></g>
				<g transform="translate({gesicht})">
					<g class="wach"><Gesicht stimmung={wachesGesicht} /></g>
					{#if stimmung === 'schlaeft'}
						<g class="traum"><Gesicht {stimmung} /></g>
					{/if}
				</g>
			</g>
		</g>
	</g>
</svg>

<style>
	.duelltasse {
		position: relative;
		display: block;
		transform-origin: 50% 100%;
		overflow: visible;
		pointer-events: none;
	}

	.koerper {
		--haut: #fff;
	}

	.bein {
		fill: none;
		stroke: var(--glieder);
		stroke-width: 9;
		stroke-linecap: round;
		stroke-linejoin: round;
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
