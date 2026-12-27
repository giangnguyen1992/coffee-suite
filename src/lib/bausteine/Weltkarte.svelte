<script lang="ts">
	import { untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import type { landmomenteErzeugen } from '#lib/albummomente.svelte.ts';
	import type { Figur } from '#lib/figuren.ts';
	import { hatFlaeche, verwandte, type Kartenflug } from '#lib/kartenflug.svelte.ts';
	import { grossregionVon, istGrossregion } from '#lib/laender.ts';
	import type { Ort } from '#lib/server/bohnenkatalog/index.ts';
	import { beetAnlegen } from '#lib/straeucher.ts';
	import Kartenleben from './Kartenleben.svelte';
	import Kartentuete from './Kartentuete.svelte';

	type Props = {
		landmasse: string;
		orte: Ort[];
		anfang: Ort | undefined;
		figuren: Figur[];
		flug: Kartenflug;
		momente: ReturnType<typeof landmomenteErzeugen>;
		sindTuetenDa: boolean;
		nennen: (land: string) => string;
		onoeffnen: (land: string) => void;
	};

	let { landmasse, orte, anfang, figuren, flug, momente, sindTuetenDa, nennen, onoeffnen }: Props =
		$props();

	const TAKT = 3000;
	const MELDUNG = 1600;
	const GLUEHZEIT = 0.7;
	const GLUEHFOLGE = 0.22;
	const LAENGSTES_AUFLEUCHTEN = 2.4;
	const WOGEN =
		'M70 250q5-5 10 0t10 0 10 0M130 320q5-5 10 0t10 0 10 0M430 175q5-5 10 0t10 0 10 0M400 280q5-5 10 0t10 0 10 0M470 380q5-5 10 0t10 0 10 0M660 330q5-5 10 0t10 0 10 0M700 300q5-5 10 0t10 0 10 0M900 200q5-5 10 0t10 0 10 0M930 340q5-5 10 0t10 0 10 0M60 120q5-5 10 0t10 0 10 0M210 380q5-5 10 0t10 0 10 0';

	const uid = $props.id();
	let perTastatur = $state(false);
	let gemeldete = $state<string>();
	let zuletztGemeldete: string | undefined;

	const vonWestNachOst = $derived(orte.toSorted((a, b) => a.stelle.x - b.stelle.x));
	const gesammelte = $derived(vonWestNachOst.filter(({ bohnen }) => bohnen.length > 0));
	const fehlende = $derived(vonWestNachOst.filter(({ bohnen }) => bohnen.length === 0));
	const gelbe = $derived(
		gesammelte.filter((ort) => hatFlaeche(ort) && momente.von(ort.land) !== 'wartet')
	);
	const wartende = $derived(
		gesammelte.filter(({ land }) => ['wartet', 'laeuft'].includes(momente.von(land) ?? ''))
	);
	const gestecknadelte = $derived(
		gesammelte.filter((ort) => !wartende.includes(ort) && !istGrossregion(ort.land))
	);
	const offener = $derived(orte.find(({ land }) => land === flug.offen));
	const partner = $derived(offener ? verwandte(offener) : []);
	const faeden = $derived(
		orte.flatMap((ort) =>
			offener && partner.includes(ort.land)
				? [{ land: ort.land, faden: verbinden(offener, ort) }]
				: []
		)
	);
	const offenesFloss = $derived(offener && istGrossregion(offener.land) ? offener.land : undefined);
	const kaffeelaenderDesFlosses = $derived(
		vonWestNachOst.filter(({ land }) => offenesFloss && grossregionVon(land) === offenesFloss)
	);
	const beet = $derived.by(() => {
		const { blick, rahmen } = flug;
		if (!offener || !hatFlaeche(offener) || !blick || !rahmen || flug.hebtAb) return;
		const andere = gesammelte.filter((ort) => ort !== offener);
		return beetAnlegen({
			ort: offener,
			landmasse,
			blick,
			rahmen,
			eigeneTuete: flug.tueten.has(offener.land) ? flug.kastenVon(offener.land) : undefined,
			andereTueten: andere.flatMap(({ land }) => flug.kastenVon(land) ?? []),
			tuetenteile: gesammelte.flatMap(({ land }) => flug.tuetenteileVon(land))
		});
	});

	$effect(regelmaessigMelden);

	function regelmaessigMelden() {
		if (prefersReducedMotion.current) return;
		const takt = setInterval(eineMelden, TAKT);
		return () => clearInterval(takt);
	}

	function eineMelden() {
		if (momente.laeuft || flug.istUnterwegs) return;
		const sichtbare = gesammelte.filter(
			({ land }) =>
				momente.von(land) !== 'wartet' &&
				(!offener || land === offener.land) &&
				flug.istImBild(land)
		);
		const andere = sichtbare.filter(({ land }) => land !== zuletztGemeldete);
		const auswahl = andere.length > 0 ? andere : sichtbare;
		gemeldete = auswahl[Math.floor(Math.random() * auswahl.length)]?.land;
		zuletztGemeldete = gemeldete;
		setTimeout(() => (gemeldete = undefined), MELDUNG);
	}

	function gluehfolge(anzahl: number): number {
		return Math.min(GLUEHFOLGE, (LAENGSTES_AUFLEUCHTEN - GLUEHZEIT) / (anzahl - 1));
	}

	function verbinden(von: Ort, nach: Ort): string {
		const [a, b] = [von.stelle, nach.stelle];
		const bogen = Math.hypot(a.x - b.x, a.y - b.y) * 0.22;
		return `M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - bogen} ${b.x} ${b.y}`;
	}

	function strichZu({ land, stelle }: Ort) {
		const tuete = flug.tueten.get(land);
		if (!tuete || !flug.blick) return;
		const { k, x, y } = flug.blick;
		const bis = { x: (tuete.x - x) / k, y: (tuete.y - y - tuete.hoehe / 3) / k };
		return `M${stelle.x} ${stelle.y}L${bis.x} ${bis.y}`;
	}
</script>

<svelte:window
	onpointerdowncapture={() => (perTastatur = false)}
	onkeydowncapture={({ metaKey, ctrlKey }) => {
		if (!metaKey && !ctrlKey) perTastatur = true;
	}}
/>

{#snippet flaeche(ort: Ort)}
	{#if ort.flaeche}
		<path d={ort.flaeche} />
	{:else}
		<circle cx={ort.stelle.x} cy={ort.stelle.y} r={(ort.kasten.rechts - ort.kasten.links) / 2} />
	{/if}
{/snippet}

<section
	class={[
		'karte',
		{
			gemessen: flug.blick,
			gleitet: flug.gleitet,
			fliegt: flug.gleitet && flug.istUnterwegs,
			buehne: momente.laeuft,
			tastatur: perTastatur
		}
	]}
	aria-label="Weltkarte"
	{@attach (karte: HTMLElement) => flug.bedienen(karte, onoeffnen)}
>
	<div
		class="schiebe"
		style:transform="translate({flug.schub.x}px, {flug.schub.y}px)"
		{@attach flug.schieben}
	>
		<div class="tueten">
			{#each sindTuetenDa ? gesammelte : [] as ort (ort.land)}
				<Kartentuete
					{ort}
					name={nennen(ort.land)}
					lage={flug.tueten.get(ort.land)}
					moment={momente.von(ort.land)}
					istFern={offener !== undefined && ort !== offener && !partner.includes(ort.land)}
					meldetSich={ort.land === gemeldete}
					vermessen={flug.tueteVermessen}
				/>
			{/each}
		</div>
		<div
			class="welt"
			style:--k={flug.blick?.k ?? 1}
			style:--mitte={anfang?.stelle.x}
			style:transform={flug.blick &&
				`translate(${flug.blick.x}px, ${flug.blick.y}px) scale(${flug.blick.k})`}
		>
			<svg viewBox="0 0 1000 480">
				<g aria-hidden="true">
					<rect class="guertel" x="-1500" y="185" width="4000" height="151" />
					<path class="wogen" d={WOGEN} />
					<defs>
						<path id="{uid}-land" d={landmasse} />
						<marker id="{uid}-stecknadel" viewBox="-3 -3 6 6" markerWidth="3" markerHeight="3">
							<circle r="1.5" />
						</marker>
					</defs>
					<use class="schatten" href="#{uid}-land" y="4" />
					<use href="#{uid}-land" />
					{#each gelbe.filter((ort) => ort.flaeche) as ort (ort.land)}
						<g class="gelb" data-land={ort.land}>{@render flaeche(ort)}</g>
					{/each}
				</g>
				{#each fehlende as ort (ort.land)}
					<g
						class="fehlt"
						data-land={ort.land}
						role="button"
						tabindex="0"
						aria-label="{nennen(ort.land)}, noch keine Bohne"
					>
						{@render flaeche(ort)}
					</g>
				{/each}
				<g aria-hidden="true">
					{#each gelbe.filter((ort) => !ort.flaeche) as insel (insel.land)}
						<g class="gelb" data-land={insel.land}>{@render flaeche(insel)}</g>
					{/each}
					{#each wartende as ort (ort.land)}
						<g class={['fehlt', momente.von(ort.land)]} data-land={ort.land}>
							{@render flaeche(ort)}
						</g>
					{/each}
				</g>
				<g class="auflage" aria-hidden="true">
					{#if offenesFloss}
						{#key offenesFloss}
							{const beimOeffnen = untrack(() => kaffeelaenderDesFlosses)}
							{const leuchtende = $derived(
								prefersReducedMotion.current ? kaffeelaenderDesFlosses : beimOeffnen
							)}
							{#each leuchtende as ort, i (ort.land)}
								<g
									class="schein"
									style:--gluehzeit="{GLUEHZEIT}s"
									style:--gluehbeginn="{i * gluehfolge(beimOeffnen.length)}s"
								>
									{@render flaeche(ort)}
								</g>
							{/each}
						{/key}
					{/if}
					{#if offener && hatFlaeche(offener)}
						<g class="offen">{@render flaeche(offener)}</g>
					{/if}
					{#each gelbe.filter(({ kleineInseln }) => kleineInseln) as ort (ort.land)}
						<path
							class={[
								'kleine-inseln',
								{ erscheint: momente.von(ort.land) === 'laeuft', verborgen: ort !== offener }
							]}
							d={ort.kleineInseln}
						/>
					{/each}
					{#each faeden as { land, faden } (land)}<path class="faden" d={faden} />{/each}
					{#each gestecknadelte as ort (ort.land)}
						<path class="strich" d={strichZu(ort)} marker-start="url(#{uid}-stecknadel)" />
					{/each}
				</g>
			</svg>
			<Kartenleben {figuren} {beet} seitAbflug={flug.seitAbflug} stehtStill={momente.laeuft} />
		</div>
	</div>
</section>

<style>
	.karte {
		--flugzeit: 0s;
		--flugkurve: cubic-bezier(0.5, 0, 0.2, 1);
		--aufschlag: 1.25s;
		position: absolute;
		inset: 0;
		cursor: grab;
		touch-action: pinch-zoom;
		-webkit-user-select: none;
		user-select: none;
		-webkit-tap-highlight-color: transparent;

		&::before {
			content: '';
			position: absolute;
			inset: -12rem 0 0;
		}

		&:active {
			cursor: grabbing;
		}

		&:focus-visible {
			outline: 0.3125rem solid var(--tinte);
			outline-offset: -0.5rem;
		}

		&:not(.tastatur),
		&:not(.tastatur) :global(button) {
			outline: none;
		}
	}

	.gleitet {
		--flugzeit: 0.9s;
	}

	.schiebe {
		position: absolute;
		inset: 0;
		will-change: transform;
	}

	.tueten {
		position: absolute;
		z-index: 1;
		top: 0;
		left: 0;
		visibility: hidden;
	}

	.gemessen .tueten {
		visibility: visible;
	}

	.welt {
		--einheit: min(100cqw / 790, 100cqh / 300);
		position: absolute;
		top: 0;
		left: 0;
		width: calc(1000 * var(--einheit));
		height: calc(480 * var(--einheit));
		transform: translate(calc(50cqw - 515 * var(--einheit)), calc(50cqh - 240 * var(--einheit)));
		transform-origin: 0 0;
	}

	.gemessen .welt {
		width: 1000px;
		height: 480px;
	}

	svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	path,
	circle {
		stroke-linejoin: round;
	}

	.guertel {
		fill: color-mix(in oklab, var(--grund), var(--milch) 24%);
	}

	.wogen {
		fill: none;
		stroke: color-mix(in oklab, var(--grund), var(--tinte) 34%);
		stroke-width: 1.6;
		stroke-linecap: round;
	}

	.schatten {
		--farbe: color-mix(in oklab, var(--boden), var(--tief) 34%);
	}

	use {
		fill: var(--farbe, var(--boden));
		stroke: var(--farbe, var(--boden));
		stroke-width: 1.4;
	}

	[data-land] {
		cursor: pointer;
	}

	.gelb {
		fill: var(--haupt);
		stroke: var(--boden);
		stroke-width: 0.8;
	}

	.fehlt {
		fill: color-mix(in oklab, var(--boden), var(--milch) 26%);
		stroke: var(--milch);
		stroke-width: calc(2.4px / var(--k));
		stroke-dasharray: 0.1px calc(6px / var(--k));
		stroke-linecap: round;
		outline: none;

		.tastatur &:focus-visible {
			stroke: var(--tinte);
			stroke-width: calc(6px / var(--k));
			stroke-dasharray: none;
		}
	}

	.auflage {
		fill: none;
		pointer-events: none;
	}

	.offen {
		stroke: var(--milch);
		stroke-width: calc(5px / var(--k));
	}

	.kleine-inseln {
		fill: var(--haupt);
	}

	.verborgen {
		visibility: hidden;
	}

	.schein {
		fill: color-mix(in srgb, var(--milch), transparent 50%);
		stroke: var(--milch);
		stroke-width: calc(4px / var(--k));
	}

	.faden {
		stroke: light-dark(var(--kaffee), var(--kurve));
		stroke-width: calc(6px / var(--k));
		stroke-linecap: round;
		stroke-dasharray: 0.1px calc(13px / var(--k));
	}

	.strich {
		stroke: var(--tief);
		stroke-width: calc(3px / var(--k));
		stroke-linecap: round;
	}

	.laeuft {
		pointer-events: none;
		opacity: 0;
	}

	.buehne :global([data-land]:not(.laeuft) .lid) {
		animation: none;
	}

	.buehne :global([data-land]:not(.laeuft) *) {
		animation-play-state: paused;
	}

	@media (width < 700px) {
		.welt {
			--einheit: calc(100cqh / 400);
			transform: translate(
				calc(50cqw - var(--mitte) * var(--einheit)),
				calc(50cqh - 2.5rem - 240 * var(--einheit))
			);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.schiebe,
		.welt {
			transition: transform var(--flugzeit) var(--flugkurve);
		}

		.strich {
			transition: opacity 0.2s;
		}

		.fliegt .strich {
			opacity: 0;
			transition: none;
		}

		.laeuft {
			animation: vergehen 0.26s var(--aufschlag) backwards;
		}

		.erscheint {
			animation: erscheinen 0.26s var(--aufschlag) backwards;
		}

		.schein {
			opacity: 0;
			animation: aufleuchten var(--gluehzeit) var(--gluehbeginn) ease-in-out;
		}

		:is(.fliegt, .buehne) .schein {
			animation-play-state: paused;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.laeuft {
			animation: vergehen 0.4s;
		}

		.erscheint {
			animation: erscheinen 0.4s;
		}
	}

	@keyframes aufleuchten {
		45% {
			opacity: 1;
		}
	}

	@keyframes erscheinen {
		from {
			opacity: 0;
		}
	}

	@keyframes vergehen {
		from {
			opacity: 1;
		}
	}
</style>
