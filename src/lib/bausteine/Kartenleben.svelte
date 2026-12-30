<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { Figur as Figurname } from '#lib/figuren.ts';
	import { SCHILD, type Beet } from '#lib/straeucher.ts';
	import Figur from './Figur.svelte';

	type Props = {
		figuren: Figurname[];
		beet: Beet | undefined;
		seitAbflug: number;
		stehtStill: boolean;
	};

	let { figuren, beet, seitAbflug, stehtStill }: Props = $props();

	const SCHILDSCHRIFT = `${SCHILD.gewicht} ${SCHILD.schrift}rem / ${SCHILD.hoehe}rem var(--text)`;
	const FAHRZEIT = 110_000;
	const HALTE = 10;
	const LIEGEPLATZ = 12;
	const KURVEN = [
		[352, 196, 392, 214, 430, 268, 446, 318],
		[446, 318, 462, 368, 492, 404, 540, 402],
		[540, 402, 612, 398, 640, 352, 668, 304],
		[668, 304, 684, 266, 660, 238, 642, 232],
		[642, 232, 628, 262, 652, 300, 690, 330],
		[690, 330, 716, 362, 668, 410, 600, 416],
		[600, 416, 540, 424, 470, 424, 432, 402],
		[432, 402, 384, 372, 392, 300, 372, 262],
		[372, 262, 360, 236, 340, 214, 352, 196]
	] as const;
	const RUNDFAHRT = abmessen(KURVEN.flatMap(kurveTeilen));

	let fahrt: Animation[] = [];

	$effect(anhalten);

	function anhalten() {
		for (const animation of fahrt) {
			if (stehtStill) animation.pause();
			else animation.play();
		}
	}

	function ablegen(boot: HTMLElement) {
		const liegeplatz = RUNDFAHRT[LIEGEPLATZ];
		if (liegeplatz) boot.style.transform = liegeplatz.transform;
		if (prefersReducedMotion.current) return;

		const zeit = { duration: FAHRZEIT, iterations: Infinity };
		const fahren = boot.animate(
			RUNDFAHRT.map(({ offset, transform }) => ({ offset, transform })),
			zeit
		);
		const wenden = boot.querySelector('.bug')?.animate(
			RUNDFAHRT.map(({ offset, blickrichtung }) => ({
				offset,
				transform: `scaleX(${blickrichtung})`,
				easing: 'steps(1, end)'
			})),
			zeit
		);
		fahrt = wenden ? [fahren, wenden] : [fahren];
		for (const animation of fahrt) animation.currentTime = FAHRZEIT * (liegeplatz?.offset ?? 0);
		return () => {
			for (const animation of fahrt) animation.cancel();
			fahrt = [];
		};
	}

	function verspaetungFesthalten(strauch: HTMLElement) {
		const verspaetung = untrack(() => seitAbflug);
		strauch.style.setProperty('--verspaetung', `${verspaetung}ms`);
	}

	function kurveTeilen([ax, ay, bx, by, cx, cy, dx, dy]: (typeof KURVEN)[number]) {
		return Array.from({ length: HALTE }, (_, i) => {
			const t = i / HALTE;
			const anteile = [(1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t ** 2 * (1 - t), t ** 3];
			const mischen = (...werte: number[]) =>
				werte.reduce((summe, wert, n) => summe + wert * (anteile[n] ?? 0), 0);
			return { x: mischen(ax, bx, cx, dx), y: mischen(ay, by, cy, dy) };
		});
	}

	function abmessen(punkte: { x: number; y: number }[]) {
		const runde = [...punkte, ...punkte.slice(0, 1)];
		let gefahren = 0;
		const halte = runde.map(({ x, y }, i) => {
			const voriger = runde[i - 1] ?? { x, y };
			const naechster = runde[i + 1] ?? runde[1];
			gefahren += Math.hypot(x - voriger.x, y - voriger.y);
			const blickrichtung = naechster && naechster.x < x ? -1 : 1;
			return { transform: `translate(${x}px, ${y}px)`, blickrichtung, gefahren };
		});
		return halte.map((halt) => ({ ...halt, offset: halt.gefahren / gefahren }));
	}
</script>

<div class={['leben', { still: stehtStill }]} aria-hidden="true">
	{#if figuren.length > 0}
		{#key prefersReducedMotion.current}
			<div class="boot" {@attach ablegen}>
				<div class="fest">
					<div class="bug">
						<div class="tasse">
							<span class="mast">
								{#each figuren as figur (figur)}<span>
										<Figur {figur} still={stehtStill} />
									</span>{/each}
							</span>
							<svg viewBox="0 0 140 70">
								<path class="henkel" d="M112 14h10a16 16 0 0 1 0 32h-16" />
								<path fill="#fff" d="M6 6H116Q114 62 74 64H48Q8 62 6 6Z" />
								<path fill="#dfe4f5" d="M92 6H116Q114 62 74 64H62Q94 50 92 6Z" />
							</svg>
						</div>
						<svg class="gischt" viewBox="0 0 150 20">
							<path d="M2 10q9-9 18 0t18 0 18 0 18 0 18 0 18 0 18 0" />
						</svg>
					</div>
				</div>
			</div>
		{/key}
	{/if}

	{#each beet?.straeucher ?? [] as { x, y, traegtKirschen, schild }, i (`${x} ${y}`)}
		<div
			class="strauch"
			style:left="{x}px"
			style:top="{y}px"
			style:--i={i}
			{@attach verspaetungFesthalten}
		>
			<div class="fest" style:--groesse={beet?.groesse}>
				<svg viewBox="0 0 60 70">
					<path class="stamm" d="M30 70V26" />
					<path fill="#1f8a5b" d="M30 57Q8 59 4 42 24 38 30 57ZQ52 59 56 42 36 38 30 57Z" />
					<path fill="#2fae72" d="M30 39Q10 41 7 24 26 20 30 39ZQ50 41 53 24 34 20 30 39Z" />
					<path fill="#57cc8f" d="M30 27Q17 14 30 1 43 14 30 27Z" />
					{#if traegtKirschen}
						<g fill="#ee2f6b">
							<circle cx="22" cy="57" r="5" />
							<circle cx="38" cy="55" r="5" />
							<circle cx="23" cy="39" r="4.5" />
							<circle cx="37" cy="40" r="4.5" />
						</g>
					{/if}
				</svg>
			</div>
			{#if schild}
				<div class="fest">
					<span
						class="schild"
						style:left="{schild.versatz.x}px"
						style:top="{schild.versatz.y}px"
						style:padding-inline="{SCHILD.polster}rem"
						style:font={SCHILDSCHRIFT}
					>
						{schild.name}
					</span>
				</div>
			{/if}
		</div>
	{/each}

	{#each ['nord', 'sued'] as wolke (wolke)}
		<svg class="wolke {wolke}" viewBox="0 0 120 50">
			<path d="M21 45A18 18 0 0 1 24 9Q34 9 39 15A24 24 0 0 1 82 13A16 16 0 0 1 101 45Z" />
		</svg>
	{/each}
</div>

<style>
	.leben {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.leben > * {
		position: absolute;
		top: 0;
		left: 0;
	}

	.fest {
		width: 0;
		height: 0;
		transform: scale(calc(var(--groesse, 1) / var(--k)));
	}

	.bug {
		width: 0;
		height: 0;
	}

	.tasse {
		position: absolute;
		bottom: -0.5rem;
		left: -2.875rem;
		width: 5.75rem;
		transform-origin: 50% 90%;

		& > svg {
			position: relative;
			display: block;
		}
	}

	.henkel {
		fill: none;
		stroke: #cfd6ee;
		stroke-width: 10;
	}

	.mast {
		position: absolute;
		bottom: 1.25rem;
		left: 0;
		display: flex;
		width: 4.75rem;
		justify-content: center;

		& span {
			flex: none;
			width: 3.5rem;
			margin-inline: -0.6rem;
		}
	}

	.gischt {
		position: absolute;
		top: -0.375rem;
		left: -3.5rem;
		width: 7rem;
		fill: none;
		stroke: #7ed3f2;
		stroke-width: 7;
		stroke-linecap: round;
	}

	.strauch svg {
		position: absolute;
		bottom: 0;
		left: -1.0625rem;
		width: 2.125rem;
		transform-origin: 50% 100%;
	}

	.schild {
		position: absolute;
		border-radius: 0.5rem;
		background: color-mix(in srgb, var(--tafel), transparent 20%);
		color: var(--auf-tafel);
		white-space: nowrap;
	}

	.stamm {
		stroke: #5f2410;
		stroke-width: 5;
		stroke-linecap: round;
	}

	.wolke {
		width: 100px;
		fill: light-dark(#fff6ea9e, #fff6ea29);
	}

	.nord {
		top: 36px;
		transform: translateX(420px);
	}

	.sued {
		top: 300px;
		width: 80px;
		transform: translateX(720px);
	}

	@media (prefers-reduced-motion: no-preference) {
		.fest {
			transition: transform var(--flugzeit) var(--flugkurve);
		}

		.tasse {
			animation: wiegen 3.4s infinite ease-in-out;
		}

		.strauch {
			--beginn: calc(0.72s + var(--i) * 0.08s - var(--verspaetung));

			& svg {
				animation: spriessen 0.5s var(--beginn) backwards;
			}
		}

		.schild {
			animation: aufploppen 0.3s calc(var(--beginn) + 0.35s) ease-out backwards;
		}

		.wolke {
			animation: ziehen 95s -30s infinite linear;
		}

		.sued {
			animation-duration: 130s;
			animation-delay: -88s;
		}

		.still,
		.still :global(*) {
			animation-play-state: paused;
		}

		.still :global(.lid) {
			animation: none;
		}
	}

	@keyframes wiegen {
		0%,
		100% {
			transform: rotate(-5deg);
		}
		50% {
			transform: rotate(5deg) translateY(-0.3rem);
		}
	}

	@keyframes spriessen {
		0% {
			transform: scale(0);
		}
		70% {
			transform: scale(1.12);
		}
	}

	@keyframes aufploppen {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		60% {
			transform: scale(1.1);
			opacity: 1;
		}
	}

	@keyframes ziehen {
		from {
			transform: translateX(-160px);
		}
		to {
			transform: translateX(1040px);
		}
	}
</style>
