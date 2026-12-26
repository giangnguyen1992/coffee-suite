<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import type { Moment } from '#lib/albummomente.svelte.ts';
	import type { Punkt } from '#lib/kartenblick.ts';
	import { TREIBGUT } from '#lib/kartenflug.svelte.ts';
	import { istGrossregion } from '#lib/laender.ts';
	import type { Ort } from '#lib/server/bohnenkatalog/index.ts';
	import Bohnenspritzer from './Bohnenspritzer.svelte';
	import Tuete from './Tuete.svelte';

	type Props = {
		ort: Ort;
		name: string;
		lage: (Punkt & { mal: number }) | undefined;
		moment: Moment | undefined;
		istFern: boolean;
		meldetSich: boolean;
		vermessen: Attachment<HTMLElement>;
	};

	let { ort, name, lage, moment, istFern, meldetSich, vermessen }: Props = $props();

	const istTreibgut = $derived(ort.land === TREIBGUT);
	const istFloss = $derived(istGrossregion(ort.land));
	const treibt = $derived(istTreibgut || istFloss);
	const gestapelte = $derived(ort.bohnen.slice(0, 2).toReversed());
	const zustand = $derived(ort.bohnen[0]?.zustand);
	const ansage = $derived.by(() => {
		const anzahl = ort.bohnen.length;
		const wo = istTreibgut ? 'Ohne Herkunft' : name;
		return `${wo}, ${anzahl} ${anzahl === 1 ? 'Bohne' : 'Bohnen'}${moment ? ', neu' : ''}`;
	});
</script>

<button
	type="button"
	class={[moment, { treibt, meldet: meldetSich, fern: istFern, vorn: (lage?.mal ?? 1) > 1 }]}
	data-land={ort.land}
	aria-label={ansage}
	style:transform={lage &&
		`translate(${lage.x}px, ${lage.y}px) scale(${lage.mal}) translate(-50%, -100%)`}
	{@attach vermessen}
>
	<span class={['bild', { gestapelt: gestapelte.length > 1 }]}>
		{#if moment === 'laeuft'}
			<svg class="schirm" viewBox="0 0 160 130" aria-hidden="true">
				<path class="leinen" d="M12 60L80 126 148 60M56 58L80 126 104 58" />
				<path
					fill="#fff6ea"
					d="M4 64C10 22 44 3 80 3S150 22 156 64Q137 50 118 64 99 50 80 64 61 50 42 64 23 50 4 64Z"
				/>
				<path
					fill="#ee2f6b"
					d="M42 64C44 28 58 8 80 3 102 8 116 28 118 64Q99 50 80 64 61 50 42 64Z"
				/>
			</svg>
		{/if}
		<span class="sprung">
			{#each gestapelte as bohne (bohne.id)}
				<span class="tuete">
					<Tuete
						name={bohne.name}
						roesterei={bohne.roesterei}
						roestgrad={bohne.roestgrad}
						schlaeft={bohne.zustand === 'getrunken'}
					/>
				</span>
			{/each}
			{#if meldetSich && zustand === 'getrunken'}<span class="schnarcher">z</span>{/if}
		</span>
		{#if istTreibgut}
			<svg class="ring" viewBox="0 0 120 40" aria-hidden="true">
				<ellipse cx="60" cy="19" rx="55" ry="16" fill="#fff6ea" />
				<path
					fill="#ff5230"
					d="M13 10Q22 5 34 4V34Q21 33 13 28ZM86 4Q98 5 107 10V28Q99 33 86 34Z"
				/>
				<path class="welle" d="M4 30q14-9 28 0t28 0 28 0 28 0" />
			</svg>
		{:else if istFloss}
			<svg class="floss" viewBox="0 0 120 40" aria-hidden="true">
				<path class="stamm hinten" d="M16 10H104" />
				<path class="stamm" d="M12 22H108" />
				<path class="seil" d="M32 3V29M88 3V29" />
				<path class="welle" d="M4 31q14-9 28 0t28 0 28 0 28 0" />
			</svg>
		{/if}
		{#if moment === 'laeuft'}<span class="spritzer"><Bohnenspritzer /></span>{/if}
	</span>
	{#if ort.bohnen.length > 1}<span class="anzahl">{ort.bohnen.length}</span>{/if}
	<b class={{ offen: zustand === 'offen' }}>{name}</b>
</button>

<style>
	button {
		--tuete: 5.25rem;
		--schrift: 1.25rem;
		position: absolute;
		display: grid;
		justify-items: center;
		width: max-content;
		min-width: var(--tuete);
		padding: 0;
		border: 0;
		border-radius: 1.25rem;
		background: none;
		color: inherit;
		transform-origin: 0 0;
		cursor: pointer;
		pointer-events: auto;
		-webkit-tap-highlight-color: transparent;

		& > * {
			pointer-events: none;
		}
	}

	button:has(.gestapelt) {
		padding-inline: 1.125rem;
	}

	.vorn {
		z-index: 1;
	}

	.bild {
		position: relative;
		width: var(--tuete);
		height: calc(var(--tuete) * 0.96);
	}

	.sprung {
		position: absolute;
		inset: 0;
		transform-origin: 50% 92%;
	}

	.tuete {
		position: absolute;
		bottom: -7%;
		left: 0;
		width: 100%;
		aspect-ratio: 4 / 5;
	}

	.gestapelt .tuete:first-child {
		translate: 1rem -0.25rem;
		rotate: 9deg;
		filter: brightness(0.82);
	}

	.anzahl {
		position: absolute;
		top: 0;
		right: 0;
		display: grid;
		place-items: center;
		min-width: 1.6em;
		height: 1.6em;
		border-radius: 50%;
		background: var(--tinte);
		color: var(--grund);
		font: 700 calc(var(--schrift) * 1.1) / 1 var(--kopf);
	}

	button:has(.floss) .anzahl {
		right: calc(50% - var(--tuete) / 2 - 1.125rem);
	}

	b {
		position: relative;
		max-width: 12rem;
		padding: 0.25em 0.5em 0.3em;
		border-radius: 1.25rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		font: 700 var(--schrift) / 1 var(--kopf);
		hyphens: auto;
		text-wrap: balance;
	}

	.offen {
		background: var(--tinte);
		color: var(--grund);
	}

	.treibt {
		min-width: 7.5rem;
	}

	.ring,
	.floss {
		position: absolute;
		bottom: -10%;
		left: 50%;
		width: 130%;
		translate: -50%;
	}

	.stamm {
		stroke: #b9743a;
		stroke-width: 14;
		stroke-linecap: round;
	}

	.hinten {
		stroke: #8f5426;
	}

	.seil {
		stroke: #fff6ea;
		stroke-width: 5;
	}

	.welle {
		fill: none;
		stroke: #7ed3f2;
		stroke-width: 7;
		stroke-linecap: round;
	}

	.schirm {
		position: absolute;
		bottom: 82%;
		left: 50%;
		width: 170%;
		translate: -50%;
		transform-origin: 50% 100%;
		opacity: 0;
	}

	.leinen {
		fill: none;
		stroke: #1c1340;
		stroke-width: 3.5;
	}

	.spritzer {
		position: absolute;
		top: 80%;
		left: 50%;
	}

	.schnarcher {
		position: absolute;
		top: 0;
		right: 0;
		font: 700 1.75rem / 1 var(--kopf);
		opacity: 0;
	}

	.wartet {
		pointer-events: none;

		& > * {
			opacity: 0;
		}
	}

	.fern:not(.wartet) .bild {
		opacity: 0.55;
	}

	@media (width < 700px) {
		button {
			--tuete: 3.75rem;
			--schrift: 0.875rem;
		}

		button:has(.gestapelt) {
			padding-inline: 0.75rem;
		}

		.gestapelt .tuete:first-child {
			translate: 0.75rem -0.25rem;
		}

		.treibt {
			min-width: 5.5rem;
		}

		b {
			max-width: 8.5rem;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		button {
			transition: transform var(--flugzeit) var(--flugkurve);
		}

		.bild {
			transition: opacity 0.3s;
		}

		.treibt .bild {
			animation: treiben 3.4s infinite alternate ease-in-out;
		}

		.meldet .sprung {
			animation: huepfen 0.76s ease-out;
		}

		.meldet .sprung:has(.schnarcher) {
			animation: schnaufen 1.3s ease-in-out;
		}

		.schnarcher {
			animation: aufsteigen 1.5s ease-out;
		}

		.laeuft {
			z-index: 2;

			& .bild {
				animation: herabschweben var(--aufschlag) linear;
			}

			& .sprung {
				animation: huepfen 0.76s var(--aufschlag) ease-out;
			}

			& .schirm {
				animation: davonwehen 0.46s var(--aufschlag) ease-in backwards;
			}

			& :is(b, .anzahl) {
				animation: aufspringen 0.34s calc(var(--aufschlag) + 0.2s) ease-out backwards;
			}
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.laeuft > * {
			animation: einblenden 0.4s;
		}
	}

	@keyframes treiben {
		from {
			transform: rotate(-4deg);
		}
		to {
			transform: translateY(-0.25rem) rotate(4deg);
		}
	}

	@keyframes huepfen {
		16% {
			transform: scale(1.1, 0.86);
		}
		42% {
			transform: translateY(-1.5rem) rotate(-7deg) scale(0.96, 1.06);
		}
		68% {
			transform: scale(1.08, 0.9);
		}
		84% {
			transform: translateY(-0.3rem);
		}
	}

	@keyframes schnaufen {
		50% {
			transform: rotate(-5deg) scale(1.03, 0.95);
		}
	}

	@keyframes aufsteigen {
		0% {
			transform: scale(0.4);
			opacity: 0;
		}
		30% {
			opacity: 1;
		}
		100% {
			transform: translate(1rem, -2.5rem) scale(1.1);
			opacity: 0;
		}
	}

	@keyframes herabschweben {
		0% {
			transform: translate(-3rem, -36rem) rotate(9deg);
		}
		30% {
			transform: translate(2.5rem, -24rem) rotate(-10deg);
		}
		62% {
			transform: translate(-2rem, -12rem) rotate(8deg);
		}
		90% {
			transform: translate(0.4rem, -2.5rem) rotate(-3deg);
		}
	}

	@keyframes davonwehen {
		0% {
			transform: none;
			opacity: 1;
		}
		50% {
			transform: translate(2rem, 0.6rem) rotate(24deg) scale(0.9, 0.5);
			opacity: 1;
		}
		100% {
			transform: translate(5rem, -0.6rem) rotate(50deg) scale(0.5, 0.2);
			opacity: 0;
		}
	}

	@keyframes aufspringen {
		0% {
			transform: scale(0);
		}
		60% {
			transform: scale(1.15);
		}
	}

	@keyframes einblenden {
		from {
			opacity: 0;
		}
	}
</style>
