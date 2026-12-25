<script module lang="ts">
	const SPRITZER = Array.from({ length: 13 }, (_, i) => {
		const winkel = -Math.PI * (0.06 + (0.88 * i) / 12);
		const weite = 7 + ((i * 5) % 7) * 0.625;
		return { x: Math.cos(winkel) * weite, y: Math.sin(winkel) * weite, drehung: i * 80 };
	});
</script>

<script lang="ts">
	import type { Attachment } from 'svelte/attachments';
	import type { Moment } from '#lib/albummomente.svelte.ts';
	import { landname } from '#lib/laender.ts';
	import type { Platz } from '#lib/server/bohnenkatalog/index.ts';
	import Tuete from './Tuete.svelte';
	import Umriss from './Umriss.svelte';

	type Props = {
		platz: Platz;
		moment: Moment | undefined;
		beobachten: Attachment<HTMLElement>;
		onoeffnen: () => void;
	};

	let { platz, moment, beobachten, onoeffnen }: Props = $props();

	const name = $derived(landname(platz.land));
	const neigung = $derived(((37 * platz.land.charCodeAt(0) + platz.land.charCodeAt(1)) % 7) - 3);
	const vorderste = $derived(platz.bohnen[0]);
	const ansage = $derived.by(() => {
		const anzahl = platz.bohnen.length;
		return `${name}, ${anzahl} ${anzahl === 1 ? 'Bohne' : 'Bohnen'}${moment ? ', neu' : ''}`;
	});
</script>

<li id="land-{platz.land}" class={moment} {@attach moment === 'wartet' && beobachten}>
	{#if vorderste}
		<button type="button" aria-label={ansage} onclick={onoeffnen}>
			<span class="bild">
				{#if moment === 'wartet' || moment === 'laeuft'}
					<span class="leer"><Umriss umriss={platz.umriss} art="leer" /></span>
				{/if}
				<span class="geneigt" style:rotate="{neigung}deg">
					<span class="umriss">
						<Umriss umriss={platz.umriss} art="sticker" offen={vorderste.zustand === 'offen'} />
					</span>
				</span>
				<span class="tuete">
					<Tuete
						name={vorderste.name}
						roesterei={vorderste.roesterei}
						roestgrad={vorderste.roestgrad}
						schlaeft={vorderste.zustand === 'getrunken'}
					/>
				</span>
				{#if platz.bohnen.length > 1}<span class="anzahl">{platz.bohnen.length}</span>{/if}
				{#if moment === 'laeuft' || moment === 'gefeiert'}<strong>Neu!</strong>{/if}
				{#if moment === 'laeuft'}
					<span class="spritzer">
						{#each SPRITZER as { x, y, drehung } (drehung)}
							<i style:--x="{x}rem" style:--y="{y}rem" style:--drehung="{drehung}deg"></i>
						{/each}
					</span>
				{/if}
			</span>
			<b>{name}</b>
		</button>
	{:else}
		<div>
			<span class="bild"><Umriss umriss={platz.umriss} art="leer" /></span>
			<b>{name}<span class="versteckt">, fehlt noch</span></b>
		</div>
	{/if}
</li>

<style>
	li {
		position: relative;
		scroll-margin-block: 30dvh;
	}

	button,
	div {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		justify-items: center;
		gap: 0.5rem;
		width: 100%;
		height: 100%;
		padding: 0;
		border: 0;
		border-radius: 1.25rem;
		background: none;
		color: inherit;
		text-align: center;
	}

	button {
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		& > * {
			pointer-events: none;
		}
	}

	:focus-visible {
		outline-color: var(--auf-tafel);
	}

	.bild {
		position: relative;
		display: block;
		width: min(var(--breite), 100%);
		aspect-ratio: 1;
	}

	.geneigt,
	.umriss,
	.leer {
		display: block;
	}

	.leer {
		position: absolute;
		inset: 0;
	}

	b {
		max-width: 100%;
		font: 600 var(--schrift) / 1.1 var(--kopf);
		hyphens: auto;
		overflow-wrap: anywhere;
	}

	div b {
		color: color-mix(in oklab, var(--auf-tafel), var(--tafel) 25%);
	}

	.tuete {
		position: absolute;
		top: 37%;
		right: -6%;
		width: 49%;
		aspect-ratio: 4 / 5;
	}

	.anzahl {
		position: absolute;
		top: 24%;
		right: -12%;
		display: grid;
		place-items: center;
		min-width: 1.6em;
		height: 1.6em;
		border-radius: 50%;
		background: var(--tinte);
		color: var(--grund);
		font: 700 var(--schrift) / 1 var(--kopf);
	}

	strong {
		position: absolute;
		top: -0.25rem;
		left: -0.75rem;
		padding: 0.35em 0.55em 0.4em;
		border-radius: 1.25rem;
		background: #d3215a;
		color: #fff;
		font: 700 var(--schrift) / 1 var(--kopf);
		rotate: -14deg;
	}

	.spritzer {
		position: absolute;
		top: 60%;
		left: 50%;
	}

	i {
		position: absolute;
		width: 0.9375rem;
		height: 1.3125rem;
		margin: -0.625rem;
		border-radius: 50%;
		background: var(--milch);
		opacity: 0;

		&:nth-child(3n) {
			background: #a34a24;
		}

		&:nth-child(3n + 1) {
			background: var(--haupt);
		}
	}

	.versteckt {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.wartet :is(.umriss, .tuete, .anzahl) {
		opacity: 0;
	}

	.laeuft {
		z-index: 1;

		& .leer {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.geneigt,
		.tuete {
			transition: scale 0.15s;
		}

		button:active :is(.geneigt, .tuete) {
			scale: 0.94;
		}

		.laeuft {
			& .leer {
				animation: zappeln 0.95s;
			}

			& .umriss {
				animation: aufklatschen 0.5s 0.62s backwards;
			}

			& .tuete {
				animation: aufspringen 0.48s 1.08s ease-out backwards;
			}

			& .anzahl {
				animation: aufspringen 0.48s 1.2s ease-out backwards;
			}

			& strong {
				animation: aufkleben 0.38s 1.37s ease-out backwards;
			}

			& i {
				animation: spritzen 0.62s 0.95s ease-out;
			}
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.laeuft :is(.umriss, .tuete, .anzahl, strong) {
			animation: einblenden 0.3s;
		}
	}

	@keyframes zappeln {
		0% {
			opacity: 1;
			transform: none;
		}
		23% {
			transform: scale(1.06) rotate(2deg);
		}
		46% {
			transform: scale(1.02) rotate(-2deg);
		}
		65%,
		99% {
			opacity: 1;
			transform: none;
		}
		100% {
			opacity: 0;
		}
	}

	@keyframes aufklatschen {
		0% {
			transform: translate(5.6rem, -16rem) rotate(70deg) scale(2.6);
			opacity: 0;
		}
		35% {
			transform: translate(3.75rem, -10.6rem) rotate(42deg) scale(2.3);
			opacity: 1;
			animation-timing-function: ease-in;
		}
		66% {
			transform: rotate(-4deg) scale(0.9);
		}
		83% {
			transform: rotate(2deg) scale(1.06);
		}
	}

	@keyframes aufspringen {
		0% {
			transform: translateY(1.875rem) scale(0);
		}
		55% {
			transform: translateY(-1rem) scale(1.12);
		}
		80% {
			transform: scale(1.05, 0.92);
		}
	}

	@keyframes aufkleben {
		0% {
			transform: rotate(-40deg) scale(0);
		}
		60% {
			transform: rotate(8deg) scale(1.25);
		}
	}

	@keyframes spritzen {
		0% {
			transform: scale(0.3);
			opacity: 1;
		}
		55% {
			transform: translate(var(--x), var(--y)) rotate(var(--drehung));
			opacity: 1;
		}
		100% {
			transform: translate(calc(var(--x) * 1.25), calc(var(--y) + 5.6rem))
				rotate(calc(var(--drehung) * 1.75)) scale(0.6);
			opacity: 0;
		}
	}

	@keyframes einblenden {
		from {
			opacity: 0;
		}
	}
</style>
