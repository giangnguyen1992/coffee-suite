<script module lang="ts">
	export type Auftritt = 'liegt' | 'wartet' | 'fliegt';
</script>

<script lang="ts">
	import { untrack } from 'svelte';
	import { istRuhig } from '#lib/albummomente.svelte.ts';
	import type { Postkarte } from '#lib/server/bohnenkatalog/index.ts';
	import Artenbalken, { artenInWorten } from './Artenbalken.svelte';
	import Drehkarte from './Drehkarte.svelte';
	import Netz, { netzInWorten } from './Netz.svelte';
	import Umriss from './Umriss.svelte';

	type Props = { postkarte: Postkarte; auftritt: Auftritt };
	type Seite = { art: 'land' | 'arten' | 'geschmack' | 'fundstueck'; titel?: string; text: string };
	type Richtung = 1 | -1;

	let { postkarte, auftritt }: Props = $props();

	const ANTEIL = 'Ungefährer Anteil am Anbau';
	const WISCHWEG = 30;
	const LUFT = 16;

	let karte: HTMLElement;
	let umgedreht = $state(0);
	let zuletzt = $state<Richtung>(1);
	let phase = $state(untrack(() => auftritt));
	let angesetzt: { zeiger: number; x: number; y: number } | undefined;
	let hatGewischt = false;

	const einordnung = $derived(postkarte.geschmack.nurGrob ? 'Nur grob' : 'Ungefähre Einordnung');
	const seiten = $derived.by((): Seite[] => {
		const { spruch, arten, geschmack, fundstuecke } = postkarte;
		const anteile = arten && `${ANTEIL}: ${artenInWorten(arten)}.`;
		const netz = `${einordnung}: ${netzInWorten(geschmack.netz)}.`;
		return [
			{ art: 'land', text: spruch },
			...(anteile ? [{ art: 'arten', titel: 'Arabica und Robusta', text: anteile } as const] : []),
			{ art: 'geschmack', titel: 'So schmeckt’s', text: `${geschmack.text} ${netz}` },
			...fundstuecke.map(
				({ ueberschrift, text }) => ({ art: 'fundstueck', titel: ueberschrift, text }) as const
			)
		];
	});
	const sichtbare = $derived(imKreis(umgedreht));
	const vorige = $derived(imKreis(umgedreht - zuletzt));

	$effect(auftreten);

	function auftreten() {
		if (phase === 'wartet') phase = auftritt;
	}

	function imKreis(seite: number): number {
		return ((seite % seiten.length) + seiten.length) % seiten.length;
	}

	function blaettern(richtung: Richtung) {
		phase = 'liegt';
		zuletzt = richtung;
		umgedreht += richtung;
	}

	function pfeilDruecken(richtung: Richtung, { detail }: MouseEvent) {
		const istKlickNachWisch = hatGewischt && detail > 0;
		if (istKlickNachWisch) return;
		hereinholen();
		blaettern(richtung);
	}

	function wischAnsetzen({ pointerType, isPrimary, pointerId, clientX, clientY }: PointerEvent) {
		hatGewischt = false;
		const kannWischen = pointerType !== 'mouse' && isPrimary;
		angesetzt = kannWischen ? { zeiger: pointerId, x: clientX, y: clientY } : undefined;
	}

	function wischen({ pointerId, clientX, clientY }: PointerEvent) {
		if (angesetzt?.zeiger !== pointerId) return;
		const weg = { x: clientX - angesetzt.x, y: clientY - angesetzt.y };
		if (Math.abs(weg.x) < WISCHWEG) return;
		angesetzt = undefined;
		if (Math.abs(weg.x) <= Math.abs(weg.y)) return;
		hatGewischt = true;
		if (hereinholen()) phase = 'liegt';
		else blaettern(weg.x < 0 ? 1 : -1);
	}

	function hereinholen(): boolean {
		const platz = karte.closest('li');
		const reihe = platz?.parentElement;
		if (!platz || !reihe) return false;
		const lage = platz.getBoundingClientRect();
		const sicht = reihe.getBoundingClientRect();
		const rechts = lage.right - sicht.right;
		const links = lage.left - sicht.left;
		if (rechts <= 1 && links >= -1) return false;
		const fehlt = rechts > 1 ? rechts + LUFT : links - LUFT;
		const behavior = istRuhig() ? 'instant' : 'smooth';
		reihe.scrollTo({ left: reihe.scrollLeft + fehlt, behavior });
		return true;
	}

	function lageVon(seite: number) {
		const [oben, unten] = umgedreht % 2 !== 0 ? ['hinten', 'vorn'] : ['vorn', 'hinten'];
		if (seite === sichtbare) return oben;
		return seite === vorige ? unten : 'weggelegt';
	}
</script>

<article
	class="postkarte"
	onpointerdown={wischAnsetzen}
	onpointermove={wischen}
	onpointerup={(ereignis) => {
		wischen(ereignis);
		angesetzt = undefined;
	}}
	onpointercancel={() => (angesetzt = undefined)}
	{@attach (element: HTMLElement) => {
		karte = element;
	}}
>
	<div class={['flug', phase]} aria-hidden="true" onanimationend={() => (phase = 'liegt')}>
		<Drehkarte halbeDrehungen={umgedreht}>
			{#each seiten as { art, titel, text }, i (i)}
				<div class={['seite', art, lageVon(i)]}>
					{#if art === 'land'}
						<span class="marke"><span>{postkarte.name}</span></span>
						<span class="umriss"><Umriss umriss={postkarte.umriss} art="sticker" /></span>
						<b>{text}</b>
					{:else}
						<b>{titel}</b>
						{#if art === 'arten' && postkarte.arten}
							<Artenbalken arten={postkarte.arten} />
							<small>{ANTEIL}</small>
						{:else if art === 'geschmack'}
							<Netz netz={postkarte.geschmack.netz} nurGrob={postkarte.geschmack.nurGrob} />
							<small>{einordnung}</small>
							<p>{postkarte.geschmack.text}</p>
						{:else}
							<p>{text}</p>
						{/if}
					{/if}
					<span class="blaettern">
						<svg viewBox="0 0 24 24"><path d="M14.5 7 9 12l5.5 5" /></svg>
						<span class="punkte">
							{#each seiten, j}<i class={{ hier: j === i }}></i>{/each}
						</span>
						<svg viewBox="0 0 24 24"><path d="M9.5 7 15 12l-5.5 5" /></svg>
					</span>
				</div>
			{/each}
		</Drehkarte>
	</div>
	<button
		type="button"
		aria-label="Postkarte aus {postkarte.name}, vorige Seite"
		onclick={(ereignis) => pfeilDruecken(-1, ereignis)}
	></button>
	<button
		type="button"
		class="vor"
		aria-label="Postkarte aus {postkarte.name}, nächste Seite"
		onclick={(ereignis) => pfeilDruecken(1, ereignis)}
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
		container-type: inline-size;
		contain-intrinsic-inline-size: 16rem;
		line-height: 1.25;
		touch-action: pan-y pinch-zoom;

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
		place-self: end start;
		width: 3.125rem;
		height: 3.125rem;
		padding: 0;
		border: 0;
		border-radius: 1rem;
		background: none;
		color: var(--auf-haupt);
		cursor: pointer;
		-webkit-tap-highlight-color: transparent;

		&:focus-visible {
			outline-color: currentColor;
			outline-offset: -0.3125rem;
		}
	}

	.vor {
		justify-self: end;
	}

	.seite {
		display: flex;
		flex-direction: column;
		gap: 0.5em;
		padding: 1.25rem 1.125rem 0.75rem;
		background: var(--karton);
		color: var(--auf-haupt);
		font-size: max(1.125rem, 18 / 256 * 100cqi);
		hyphens: auto;
		hyphenate-limit-chars: 10 4 4;
		overflow-wrap: anywhere;
	}

	.weggelegt {
		visibility: hidden;
		opacity: 0;
	}

	b {
		font: 700 1.35em / 1.1 var(--kopf);
	}

	.land b {
		font-size: 1.5em;
	}

	small {
		font-size: 0.75em;
		line-height: 1.1;
		text-align: center;
	}

	.geschmack p {
		font-size: 0.8em;
		line-height: 1.2;
	}

	.fundstueck p {
		font-size: 0.945em;
	}

	.umriss {
		--stickerrand: 5;
		--sticker: light-dark(var(--boden), #ff7a5c);
		flex: 1;
		contain: size;
		width: 80%;
		margin: 0 auto;

		& :global(svg) {
			height: 100%;
		}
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

	.blaettern {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin: auto -0.375rem 0;

		& svg {
			width: 1.625rem;
			border-radius: 50%;
			background: color-mix(in srgb, currentColor, transparent 86%);
			fill: none;
			stroke: currentColor;
			stroke-width: 2.6;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
	}

	.punkte {
		display: flex;
		gap: 0.375rem;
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
