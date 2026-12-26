<script lang="ts">
	import {
		endesatz,
		letzterMahlgrad,
		mahlgradtext,
		mahlgradverlaufssatz,
		zeitachsentitel
	} from '#lib/rezeptsaetze.ts';
	import type { Mahlgradverlauf, Packungsverlauf } from '#lib/server/rezeptbuch/index.ts';

	type Wert = { text: string; istAlt: boolean; x: number; y: number; breite: number };

	let { verlauf }: { verlauf: Mahlgradverlauf } = $props();

	const RAND = 14;
	const TAGESABSTAENDE = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
	const PLATZ_JE_STRICH = 52;
	const ZIFFERNBREITE = 0.62;
	const LUFT = 4;

	let breite = $state(0);

	const istSchmal = $derived(breite < 500);
	const schrift = $derived(istSchmal ? 15 : 18);
	const hoehe = $derived(istSchmal ? 204 : 236);
	const packungen = $derived(verlauf.vorige ? [verlauf.vorige, verlauf.diese] : [verlauf.diese]);
	const tage = $derived(
		spanneVon(packungen.flatMap(({ stufen, bis }) => [...stufen.map(({ tag }) => tag), bis]))
	);
	const mahlgrade = $derived(
		spanneVon(packungen.flatMap(({ stufen }) => stufen.map(({ mahlgrad }) => mahlgrad)))
	);
	const basis = $derived(hoehe - 2.6 * schrift);
	const striche = $derived.by(() => {
		const plaetze = (breite - 2 * RAND) / PLATZ_JE_STRICH;
		const passt = (abstand: number) => (tage.bis - tage.von) / abstand <= plaetze;
		const abstand = TAGESABSTAENDE.find(passt) ?? 1000;
		const erster = Math.ceil(tage.von / abstand);
		const letzter = Math.floor(tage.bis / abstand);
		return Array.from({ length: letzter - erster + 1 }, (_, stelle) => (erster + stelle) * abstand);
	});
	const werte = $derived.by(() => {
		const gesetzte: Wert[] = [];
		for (const wert of packungen.toReversed().flatMap(wertePlatzieren)) {
			if (!gesetzte.some((anderer) => ueberdeckt(wert, anderer))) gesetzte.push(wert);
		}
		return gesetzte;
	});
	const heute = $derived(endeVon(verlauf.diese));

	function spanneVon(zahlen: number[]) {
		return { von: Math.min(...zahlen), bis: Math.max(...zahlen) };
	}

	function anteil({ von, bis }: { von: number; bis: number }, zahl: number): number {
		return 0.5 + (zahl - (von + bis) / 2) / Math.max(bis - von, 1);
	}

	function x(tag: number): number {
		return RAND + anteil(tage, tag) * (breite - 2 * RAND);
	}

	function y(mahlgrad: number): number {
		const [oben, unten] = [1.6 * schrift, basis - 1.7 * schrift];
		return unten - anteil(mahlgrade, mahlgrad) * (unten - oben);
	}

	function linie({ stufen, bis }: Packungsverlauf): string {
		const [erste, ...weitere] = stufen;
		const treppe = weitere.map(({ tag, mahlgrad }) => `H${x(tag)}V${y(mahlgrad)}`).join('');
		return `M${x(erste.tag)} ${y(erste.mahlgrad)}${treppe}H${x(bis)}`;
	}

	function endeVon(packung: Packungsverlauf) {
		return { x: x(packung.bis), y: y(letzterMahlgrad(packung)) };
	}

	function wertePlatzieren(packung: Packungsverlauf): Wert[] {
		const istAlt = packung !== verlauf.diese;
		return packung.stufen.toReversed().map(({ tag, mahlgrad }) => {
			const text = mahlgradtext(mahlgrad);
			const textbreite = text.length * ZIFFERNBREITE * schrift;
			return {
				text,
				istAlt,
				x: Math.min(x(tag) + 5, breite - textbreite),
				y: y(mahlgrad) + (istAlt ? -0.5 : 1.3) * schrift,
				breite: textbreite
			};
		});
	}

	function ueberdeckt(einer: Wert, anderer: Wert): boolean {
		return (
			einer.x < anderer.x + anderer.breite + LUFT &&
			anderer.x < einer.x + einer.breite + LUFT &&
			Math.abs(einer.y - anderer.y) < schrift
		);
	}
</script>

<div class="kurve">
	<h3>So wanderte der Mahlgrad</h3>
	{#if verlauf.vorige}
		<ul>
			<li>diese Packung</li>
			<li class="alt">vorige Packung</li>
		</ul>
	{/if}
	<p class="wort">{mahlgradverlaufssatz(verlauf)}</p>
	<div style:height="{hoehe}px" bind:clientWidth={breite}>
		{#if breite > 0}
			<svg aria-hidden="true" font-size={schrift}>
				{#each striche as strich (strich)}
					<path class="raster" d="M{x(strich)} 0V{basis}" />
					<text x={x(strich)} y={basis + 1.1 * schrift} text-anchor="middle">{strich}</text>
				{/each}
				<path class="raster" d="M0 {basis}H{breite}" />
				<text x={breite} y={hoehe - 0.25 * schrift} text-anchor="end">
					{zeitachsentitel(verlauf.ab)}
				</text>
				{#if verlauf.vorige}
					{const ende = $derived(endeVon(verlauf.vorige))}
					<path class="linie alt" d={linie(verlauf.vorige)} />
					{#if verlauf.vorige.stufen[0].tag === verlauf.vorige.bis}
						<circle class="alt" cx={ende.x} cy={ende.y} r="5" />
					{/if}
				{/if}
				<circle class="hof" cx={heute.x} cy={heute.y} r="9" />
				<path class="linie diese" d={linie(verlauf.diese)} />
				{#each werte as wert (wert)}
					<text class={['wert', { alt: wert.istAlt }]} x={wert.x} y={wert.y}>{wert.text}</text>
				{/each}
				<circle cx={heute.x} cy={heute.y} r="6.5" />
			</svg>
		{/if}
	</div>
	<p>
		Kleiner ist feiner. Alle Werte sind auf dein heutiges Rezept umgerechnet.
		{#if verlauf.vorige}{endesatz(verlauf.vorige)}{/if}
	</p>
</div>

<style>
	.kurve {
		--flaeche: color-mix(in oklab, var(--tafel), var(--auf-tafel) 11%);
		--farbe: var(--kurve);
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.375rem;
		padding: 0.875rem 1rem;
		border-radius: 1.25rem;
		background: var(--flaeche);
		font-size: clamp(1rem, 0.9rem + 0.3vw, 1.1875rem);
	}

	h3 {
		margin: 0;
		font: 700 1.25em / 1.1 var(--kopf);
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		align-items: center;
		gap: 0.625rem;

		&::before {
			content: '';
			flex: none;
			width: 2.25rem;
			height: 0.4375rem;
			border-radius: 1rem;
			background: var(--farbe);
		}
	}

	.alt {
		--farbe: var(--kurve-alt);
	}

	.wort {
		position: absolute;
		overflow: hidden;
		width: 1px;
		height: 1px;
		clip-path: inset(50%);
	}

	p {
		text-wrap: pretty;
	}

	svg {
		display: block;
		width: 100%;
		height: 100%;
	}

	text {
		fill: currentColor;
		font-weight: 500;
	}

	.raster {
		stroke: currentColor;
		stroke-width: 1;
		opacity: 0.25;
	}

	.linie {
		fill: none;
		stroke: var(--farbe);
		stroke-width: 5;
		stroke-linecap: round;
		stroke-linejoin: round;

		&.alt {
			stroke-width: 3.5;
		}
	}

	.wert {
		stroke: var(--flaeche);
		stroke-width: 4;
		stroke-linejoin: round;
		paint-order: stroke;

		&:not(.alt) {
			font-weight: 800;
		}
	}

	circle {
		fill: var(--farbe);
	}

	.hof {
		fill: var(--flaeche);
	}
</style>
