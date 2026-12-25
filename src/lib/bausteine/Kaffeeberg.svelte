<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Figur } from '#lib/figuren.ts';
	import { bergmaler, skalaBilden, type Masse } from '#lib/shot/bergmaler.ts';
	import { druckBei, PLAN_VOR_TROPFEN, type Druckplan } from '#lib/shot/druckplan.ts';
	import { endeVon, wertBei, type Messreihe, type Messwert } from '#lib/shot/messreihe.ts';
	import { anfangFuer, weiterruecken } from '#lib/shot/zeiger.ts';
	import FigurBild from './Figur.svelte';

	type Props = {
		reihe: Messreihe;
		abschnitte: number;
		zielmenge: number;
		plan: Druckplan;
		vergleich: Messreihe | undefined;
		figur: Figur | null;
		fliesst: boolean;
		istFertig: boolean;
		kopfUnten: number;
		tafel: HTMLElement | undefined;
		zeigen: (wert: Messwert) => void;
	};

	let {
		reihe,
		abschnitte,
		zielmenge,
		plan,
		vergleich,
		figur,
		fliesst,
		istFertig,
		kopfUnten,
		tafel,
		zeigen
	}: Props = $props();

	const uid = $props.id();
	const ACHSE_MINDESTENS = 26;
	const ACHSE_LAENGER = 8;
	const VOLLE_KRAFT_FLUSS = 1.4;
	const HOECHSTENS_JE_BILD_MS = 100;
	const TAKT_MS = 100;

	const zahl = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

	let leinwand: HTMLCanvasElement;
	let schwimmer: HTMLElement;
	let geist: HTMLElement | undefined;
	let punkt: HTMLElement | undefined;
	let bergpunkt: HTMLElement | undefined;
	let nadel: HTMLElement;
	let breite = $state(0);
	let hoehe = $state(0);
	let figurhoehe = $state(0);
	let achseBis = $state(
		untrack(() => Math.max(ACHSE_MINDESTENS, vergleich ? endeVon(vergleich).ms / 1000 + 3 : 0))
	);
	let gezeigteMs = $state(untrack(() => anfangFuer(reihe)));

	const ruhig = $derived(prefersReducedMotion.current);
	const skala = $derived(
		skalaBilden(
			{ breite, hoehe, kopfUnten, figur: figurhoehe } satisfies Masse,
			zielmenge,
			achseBis
		)
	);
	const druck = $derived(druckBei(plan, gezeigteMs / 1000 + PLAN_VOR_TROPFEN));
	const vergleichspfad = $derived(
		vergleich &&
			`M0 ${skala.boden}H${skala.x(0)}L${vergleich
				.map(({ ms, gramm }) => `${skala.x(ms / 1000)} ${skala.y(gramm)}`)
				.join('L')}`
	);
	const planpfad = $derived(
		`M0 100L${plan
			.map(([sekunde, bar]) => `${skala.x(sekunde - PLAN_VOR_TROPFEN)} ${100 - bar * 10}`)
			.join('L')}H${breite + 10}V100Z`
	);

	$effect(zeichnen);

	function zeichnen() {
		void [abschnitte, istFertig];
		if (!breite || !figurhoehe) return;
		const maler = bergmaler(leinwand);
		let ms = untrack(() => gezeigteMs);
		let achseZiel = untrack(() => achseBis);
		let kraft = 0;
		let uhr = 0;
		let zuletzt: number | undefined;
		let rahmen = requestAnimationFrame(bild);
		return () => cancelAnimationFrame(rahmen);

		function bild(zeit: number) {
			const vergangen = Math.min(HOECHSTENS_JE_BILD_MS, zeit - (zuletzt ?? zeit));
			zuletzt = zeit;
			uhr += vergangen / 1000;
			ms = weiterruecken(ms, reihe, vergangen);
			const wert = wertBei(reihe, ms);
			if (vergangen === 0 || Math.floor(ms / TAKT_MS) !== Math.floor(gezeigteMs / TAKT_MS)) {
				gezeigteMs = ms;
				zeigen(wert);
			}

			achseVerlaengern(vergangen);
			const volle = ruhig || !fliesst ? 0 : Math.min(1, wert.fluss / VOLLE_KRAFT_FLUSS);
			kraft = ruhig ? 0 : kraft + (volle - kraft) * (1 - Math.exp(-vergangen / 160));
			const kamm = maler.malen(skala, reihe, ms, kraft, uhr);
			figurenSetzen(wert, kamm);
			rahmen = requestAnimationFrame(bild);
		}

		function achseVerlaengern(vergangen: number) {
			const { breite, x } = skala;
			const amRand = x(ms / 1000) > breite - Math.max(0.05 * breite, 0.5 * figurhoehe);
			if (amRand && achseZiel - achseBis < 1) achseZiel += ACHSE_LAENGER;
			const fehlt = achseZiel - achseBis;
			if (fehlt <= 0) return;
			const anteil = ruhig || fehlt < 0.05 ? 1 : 1 - Math.exp(-vergangen / 140);
			achseBis += fehlt * anteil;
		}

		function figurenSetzen({ gramm }: Messwert, kamm: number) {
			const { x, y, boden, einheit, hoechsterFuss } = skala;
			const kante = x(ms / 1000);
			verschieben(nadel, kante, 0);
			if (ruhig) {
				const verdeckt = istFertig && tafel && tafel.getBoundingClientRect().left < figurhoehe;
				verschieben(schwimmer, 0.5 * figurhoehe, verdeckt ? tafel.offsetTop : boden);
				verschieben(bergpunkt, kante, y(gramm));
			} else {
				const davor = y(wertBei(reihe, ms - 1000).gramm) - y(gramm);
				const steigung = (Math.atan2(davor, x(1) - x(0)) * 180) / Math.PI;
				const neigung = kraft * (5 * Math.sin(uhr * 2.4) - 0.45 * steigung);
				const links = Math.max(0.42 * figurhoehe, kante);
				verschieben(schwimmer, links, Math.max(hoechsterFuss, kamm), neigung);
			}
			if (!vergleich) return;
			const geistwert = wertBei(vergleich, ms);
			const geistX = x(Math.min(ms, endeVon(vergleich).ms) / 1000);
			const geistY = y(geistwert.gramm);
			verschieben(punkt, geistX, geistY);
			const naehe = Math.max(0, 1 - Math.abs(geistY - kamm) / (17 * einheit));
			const schweben = (1.6 + 0.7 * Math.sin(uhr * 1.9)) * einheit;
			verschieben(
				geist,
				Math.max(0.35 * figurhoehe, geistX - (1.2 + 13.5 * naehe) * einheit),
				Math.max(hoechsterFuss, geistY - schweben),
				4 * Math.sin(uhr * 1.3)
			);
		}
	}

	function verschieben(teil: HTMLElement | undefined, x: number, y: number, grad = 0) {
		if (!teil) return;
		teil.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${grad.toFixed(2)}deg)`;
	}
</script>

<div class="kaffeeberg" bind:clientWidth={breite} bind:clientHeight={hoehe}>
	<canvas
		aria-hidden="true"
		{@attach (element: HTMLCanvasElement) => {
			leinwand = element;
		}}
	></canvas>
	{#if vergleichspfad}
		<svg class="vergleich" aria-hidden="true"><path d={vergleichspfad} /></svg>
	{/if}
	<p class="ziel" style:top="{skala.y(zielmenge)}px"><b>Ziel {zahl.format(zielmenge)}&nbsp;g</b></p>
	{#if vergleich}
		<i
			class="punkt"
			aria-hidden="true"
			{@attach (element: HTMLElement) => {
				punkt = element;
			}}
		></i>
		{#if !ruhig && figur}
			<div
				class="geist"
				aria-hidden="true"
				{@attach (element: HTMLElement) => {
					geist = element;
				}}
			>
				<FigurBild {figur} />
				<svg class="saum" viewBox="0 0 220 236">
					<path d="M68 184Q78 220 90 204T110 206T130 204T152 184Z" />
				</svg>
			</div>
		{/if}
	{/if}
	{#if ruhig}<i
			class="punkt eigener"
			aria-hidden="true"
			{@attach (element: HTMLElement) => {
				bergpunkt = element;
			}}
		></i>{/if}
	<div
		class="schwimmer"
		{@attach (element: HTMLElement) => {
			schwimmer = element;
		}}
	>
		<div class="figurhoehe" bind:clientHeight={figurhoehe}></div>
		{#if figur}<FigurBild {figur} stimmung={istFertig ? 'sieg' : 'laeuft'} />{/if}
	</div>
	<div class="fahrplan">
		<svg preserveAspectRatio="none" viewBox="0 0 {breite || 1} 100" aria-hidden="true">
			<defs>
				<pattern
					id="{uid}-schraffur"
					width="9"
					height="9"
					patternUnits="userSpaceOnUse"
					patternTransform="rotate(45)"
				>
					<path class="strich" d="M0 0V9" />
				</pattern>
			</defs>
			<path class="plan" d={planpfad} fill="url(#{uid}-schraffur)" />
		</svg>
		<i
			class="nadel"
			{@attach (element: HTMLElement) => {
				nadel = element;
			}}
		></i>
		<p>Druck, geplant: <b>{zahl.format(druck)} bar</b></p>
	</div>
</div>

<style>
	.kaffeeberg {
		--figur: clamp(6.25rem, min(27vw, 22dvh), 11.5rem);
		position: absolute;
		inset: 0;
		overflow: hidden;
	}

	canvas,
	.vergleich,
	.fahrplan svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	canvas {
		color: var(--kaffee);
	}

	.vergleich path {
		fill: none;
		stroke: color-mix(in oklab, var(--tinte), var(--milch) 45%);
		stroke-width: 5;
		stroke-dasharray: 1 13;
		stroke-linecap: round;
	}

	.ziel {
		position: absolute;
		inset-inline: 0;
		border-top: 0.4375rem dashed var(--tinte);

		& b {
			position: absolute;
			left: var(--rand);
			bottom: 0.75rem;
			font-size: clamp(1.375rem, 1.1rem + 1.4vw, 2.25rem);
			font-weight: 800;
			line-height: 1;
		}
	}

	@media (width < 700px) {
		.ziel b {
			width: min-content;
		}
	}

	.schwimmer,
	.geist,
	.punkt,
	.nadel {
		position: absolute;
		top: 0;
		left: 0;
		will-change: transform;
	}

	.schwimmer :global(.figur),
	.geist :global(.figur),
	.figurhoehe,
	.saum {
		position: absolute;
		bottom: calc(var(--figur) * -0.08);
		left: 0;
		height: var(--figur);
		aspect-ratio: 220 / 236;
		translate: -50% 0;
	}

	.geist {
		--figur: calc(clamp(6.25rem, min(27vw, 22dvh), 11.5rem) * 0.7);
		--glieder: transparent;
		opacity: 0.72;

		& :global(.koerper) {
			--haut: var(--milch) !important;
		}

		& :global(:is(.haltung, .lid)) {
			animation: none;
		}
	}

	.saum {
		fill: var(--milch);
	}

	.punkt::before {
		content: '';
		position: absolute;
		width: 1.5rem;
		aspect-ratio: 1;
		border: 0.25rem solid var(--tinte);
		border-radius: 50%;
		background: var(--milch);
		translate: -50% -50%;
	}

	.eigener::before {
		width: 1.75rem;
		background: var(--haupt);
	}

	.fahrplan {
		position: absolute;
		inset: auto 0 0;
		height: 14%;
		background: var(--band);
		color: var(--auf-band);

		& p {
			position: absolute;
			bottom: 0.75rem;
			left: calc(var(--rand) - 0.75rem);
			padding: 0.125rem 0.75rem;
			border-radius: 0.625rem;
			background: var(--band);
			font-size: clamp(1.125rem, 0.95rem + 0.9vw, 1.875rem);
			line-height: 1.2;
			font-variant-numeric: tabular-nums;
		}
	}

	.plan {
		stroke: currentColor;
		stroke-width: 4;
		stroke-dasharray: 2 9;
		stroke-linecap: round;
		vector-effect: non-scaling-stroke;
	}

	.strich {
		stroke: currentColor;
		stroke-width: 3;
		opacity: 0.28;
	}

	.nadel {
		bottom: 0;
		border-left: 0.3125rem solid var(--haupt);
	}
</style>
