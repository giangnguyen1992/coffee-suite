<script module lang="ts">
	export type Auftritt = 'liegt' | 'wartet' | 'fliegt';
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import type { Postkarte } from '#lib/server/bohnenkatalog/index.ts';
	import Drehkarte from './Drehkarte.svelte';
	import Umriss from './Umriss.svelte';

	type Props = { postkarte: Postkarte; auftritt: Auftritt };

	let { postkarte, auftritt }: Props = $props();

	const ANBAUREGIONEN = 'Anbauregionen';

	let umgedreht = $state(0);
	let phase = $state(untrack(() => auftritt));

	const seiten = $derived([
		{ titel: undefined, text: postkarte.spruch },
		{ titel: 'So schmeckt’s', text: postkarte.geschmack },
		...(postkarte.anbauregionen.length > 0
			? [{ titel: ANBAUREGIONEN, text: postkarte.anbauregionen.join(', ') }]
			: []),
		...postkarte.fundstuecke.map((text) => ({ titel: 'Fundstück', text }))
	]);
	const sichtbare = $derived(umgedreht % seiten.length);
	const vorige = $derived((umgedreht + seiten.length - 1) % seiten.length);

	$effect(auftreten);

	function auftreten() {
		if (phase === 'wartet') phase = auftritt;
	}

	function umdrehen() {
		phase = 'liegt';
		umgedreht++;
	}

	function lageVon(seite: number) {
		const [oben, unten] = umgedreht % 2 === 1 ? ['hinten', 'vorn'] : ['vorn', 'hinten'];
		if (seite === sichtbare) return oben;
		return seite === vorige ? unten : 'weggelegt';
	}
</script>

<article class="postkarte">
	<div class={['flug', phase]} aria-hidden="true" onanimationend={() => (phase = 'liegt')}>
		<Drehkarte halbeDrehungen={umgedreht}>
			{#each seiten as { titel, text }, i (i)}
				<div class={['seite', lageVon(i)]}>
					{#if titel}
						<b>{titel}</b>
						<p class={{ ungetrennt: titel === ANBAUREGIONEN }}>{text}</p>
					{:else}
						<span class="marke"><span>{postkarte.name}</span></span>
						<span class="umriss"><Umriss umriss={postkarte.umriss} art="sticker" /></span>
						<b>{text}</b>
					{/if}
					<span class="punkte">
						{#each seiten, j}<i class={{ hier: j === i }}></i>{/each}
					</span>
				</div>
			{/each}
		</Drehkarte>
	</div>
	<button type="button" aria-label="Postkarte aus {postkarte.name} umdrehen" onclick={umdrehen}
	></button>
	<div class="versteckt" aria-live="polite" aria-atomic="true">
		{const { titel, text } = $derived(seiten[sichtbare])}
		{#if titel}<p>{titel}</p>{/if}
		<p>{text}</p>
	</div>
</article>

<style>
	.postkarte {
		position: relative;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		height: 100%;
		contain: inline-size;
		contain-intrinsic-inline-size: 16rem;
		font-size: 1.125rem;
		line-height: 1.25;

		&::before {
			content: '';
			grid-area: 1 / 1;
			aspect-ratio: 3 / 5;
		}
	}

	.flug {
		grid-area: 1 / 1;
		perspective: 75rem;
	}

	button {
		position: relative;
		grid-area: 1 / 1;
		padding: 0;
		border: 0;
		border-radius: 1.875rem;
		background: none;
		color: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		&:focus-visible {
			outline-color: currentColor;
		}
	}

	.seite {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 1.25rem;
		background: var(--karton);
		color: var(--auf-haupt);
		hyphens: auto;
		hyphenate-limit-chars: 10 4 4;
		overflow-wrap: anywhere;
	}

	.weggelegt {
		visibility: hidden;
		opacity: 0;
	}

	b {
		font: 700 1.5em / 1.1 var(--kopf);
	}

	.ungetrennt {
		hyphens: manual;
	}

	.umriss {
		--stickerrand: 5;
		--sticker: light-dark(var(--boden), #ff7a5c);
		width: 80%;
		margin: auto;
	}

	.marke {
		--zahn: 0.5rem;
		align-self: end;
		display: grid;
		width: calc(13 * var(--zahn));
		height: calc(10 * var(--zahn));
		padding: calc(1.25 * var(--zahn));
		background: #fff;
		rotate: 4deg;
		mask:
			linear-gradient(#000 0 0) center / calc(100% - var(--zahn)) calc(100% - var(--zahn)) no-repeat,
			radial-gradient(circle, #0000 32%, #000 36%) calc(var(--zahn) / -2) calc(var(--zahn) / -2) /
				var(--zahn) var(--zahn);

		& span {
			display: grid;
			place-content: center;
			background: var(--haupt);
			font: 700 0.875rem / 1.05 var(--kopf);
			text-align: center;
			hyphenate-limit-chars: 10 4 5;
		}
	}

	.punkte {
		display: flex;
		justify-content: center;
		gap: 0.375rem;
		margin-top: auto;
	}

	i {
		width: 0.5rem;
		height: 0.5rem;
		border-radius: 50%;
		background: currentColor;
		opacity: 0.25;
	}

	.hier {
		opacity: 1;
	}

	.versteckt {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	@media (prefers-reduced-motion: no-preference) {
		.wartet {
			opacity: 0;
		}

		.fliegt {
			animation: hereinfliegen 0.6s cubic-bezier(0.2, 0.8, 0.3, 1.1);
		}
	}

	@keyframes hereinfliegen {
		from {
			transform: translate(-3.5rem, -4rem) rotate(-14deg) scale(1.15);
			opacity: 0;
		}
	}
</style>
