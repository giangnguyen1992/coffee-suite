<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Figur } from '#lib/figuren.ts';
	import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';
	import Gefaess from './Gefaess.svelte';

	type Paar = [links: number, rechts: number, y: number];
	type Bau = {
		haut: string;
		gesicht: [x: number, y: number];
		arme?: Paar;
		beine: Paar;
		rumpf: Snippet;
	};

	type Props = { figur: Figur | Getraenk; jubelt: boolean; children: Snippet };

	let { figur, jubelt, children }: Props = $props();

	const TASSENBEINE: Paar = [82, 128, 190];

	const BAUTEN: Record<Figur | Getraenk, Bau> = {
		bohne: {
			haut: '#a34a24',
			gesicht: [107, 108],
			arme: [36, 184, 126],
			beine: [84, 136, 190],
			rumpf: bohne
		},
		tropfen: {
			haut: '#fff6ea',
			gesicht: [110, 122],
			arme: [38, 182, 140],
			beine: [84, 136, 190],
			rumpf: tropfen
		},
		wuerfel: {
			haut: '#7ed3f2',
			gesicht: [104, 112],
			arme: [34, 186, 130],
			beine: [84, 136, 190],
			rumpf: wuerfel
		},
		tasse: {
			haut: '#ffd53d',
			gesicht: [98, 118],
			arme: [30, 172, 132],
			beine: [78, 126, 190],
			rumpf: tasse
		},
		kaennchen: {
			haut: '#c3cbe6',
			gesicht: [104, 112],
			arme: [46, 166, 138],
			beine: [84, 136, 190],
			rumpf: kaennchen
		},
		siebtraeger: {
			haut: '#8f9ac4',
			gesicht: [92, 118],
			arme: [30, 156, 140],
			beine: [70, 118, 190],
			rumpf: siebtraeger
		},
		mokka: {
			haut: '#8fdcae',
			gesicht: [104, 92],
			arme: [64, 156, 126],
			beine: [84, 136, 190],
			rumpf: mokka
		},
		croissant: {
			haut: '#f7a83b',
			gesicht: [110, 90],
			arme: [24, 196, 126],
			beine: [88, 132, 132],
			rumpf: croissant
		},
		becher: {
			haut: '#ff7a5c',
			gesicht: [104, 118],
			arme: [52, 168, 140],
			beine: [84, 136, 190],
			rumpf: becher
		},
		keks: {
			haut: '#e3a35f',
			gesicht: [100, 108],
			arme: [28, 188, 128],
			beine: [84, 136, 190],
			rumpf: keks
		},
		'flat-white': { haut: '#fff', gesicht: [101, 136], beine: TASSENBEINE, rumpf: flatWhite },
		cappuccino: { haut: '#fff', gesicht: [101, 136], beine: TASSENBEINE, rumpf: cappuccino },
		latte: { haut: '#fff6ea', gesicht: [104, 102], beine: TASSENBEINE, rumpf: latte },
		espresso: { haut: '#fff', gesicht: [98, 150], beine: TASSENBEINE, rumpf: espresso }
	};
	const { haut, gesicht, arme, beine, rumpf } = $derived(BAUTEN[figur]);
</script>

<g class="koerper" style:--haut={haut}>
	{#if jubelt && arme}{@render erhobeneArme(arme)}{/if}
	{@render stehendeBeine(beine)}
	{@render rumpf()}
	<g transform="translate({gesicht.join(' ')})">{@render children()}</g>
</g>

{#snippet erhobeneArme([links, rechts, y]: Paar)}
	<path
		class="arm"
		style:transform-origin="110px {y}px"
		d="M{links + 6} {y}q-28 -14 -24 -52M{rechts - 6} {y}q28 -14 24 -52"
	/>
{/snippet}

{#snippet stehendeBeine([links, rechts, y]: Paar)}
	<path class="bein" d="M{links} {y}V228h-14M{rechts} {y}V228h14" />
{/snippet}

{#snippet flatWhite()}
	<g transform="translate(0 20)"><Gefaess getraenk="flat-white" /></g>
{/snippet}

{#snippet cappuccino()}
	<g transform="translate(0 12)"><Gefaess getraenk="cappuccino" /></g>
{/snippet}

{#snippet latte()}
	<g transform="translate(0 5)"><Gefaess getraenk="latte" /></g>
{/snippet}

{#snippet espresso()}
	<g transform="translate(0 36)"><Gefaess getraenk="espresso" /></g>
{/snippet}

{#snippet bohne()}
	<ellipse cx="110" cy="112" rx="76" ry="96" fill="var(--haut)" /><path
		d="M150 40C186 84 182 158 140 196C160 150 166 90 150 40Z"
		fill="var(--schatten)"
	/><path
		d="M116 18C92 40 126 54 108 74"
		fill="none"
		stroke="var(--schatten)"
		stroke-width="9"
		stroke-linecap="round"
	/>
{/snippet}

{#snippet tropfen()}
	<path
		d="M110 8C150 62 186 100 186 136A76 66 0 0 1 34 136C34 100 70 62 110 8Z"
		fill="var(--haut)"
	/><path
		d="M150 62C172 90 186 114 186 136A76 66 0 0 1 116 202C158 176 168 120 150 62Z"
		fill="var(--schatten)"
	/>
{/snippet}

{#snippet wuerfel()}
	<rect x="32" y="40" width="156" height="158" rx="30" fill="var(--haut)" /><path
		d="M150 40H158A30 30 0 0 1 188 70V168A30 30 0 0 1 158 198H112C152 178 160 110 150 40Z"
		fill="var(--schatten)"
	/><path
		d="M56 68h20M56 68v18"
		stroke="#fff"
		stroke-width="9"
		stroke-linecap="round"
		fill="none"
	/>
{/snippet}

{#snippet tasse()}
	<path
		d="M168 92h14a22 22 0 0 1 0 50h-20"
		fill="none"
		stroke="var(--schatten)"
		stroke-width="17"
		stroke-linecap="round"
	/><path d="M28 66H176V126A74 72 0 0 1 28 126Z" fill="var(--haut)" /><path
		d="M144 66H176V126A74 72 0 0 1 104 198C142 178 150 120 144 66Z"
		fill="var(--schatten)"
	/><ellipse cx="102" cy="66" rx="74" ry="17" fill="var(--haut)" /><ellipse
		cx="102"
		cy="66"
		rx="62"
		ry="11"
		fill="#6d2f1c"
	/><path d="M80 66q22 -9 44 0q-22 9 -44 0z" fill="#fff6ea" /><path
		d="M82 36q-10 -12 0 -22M118 36q-10 -12 0 -22"
		fill="none"
		stroke="#fff6ea"
		stroke-width="8"
		stroke-linecap="round"
	/>
{/snippet}

{#snippet kaennchen()}
	<path
		d="M160 78h12a22 22 0 0 1 22 24v28a24 24 0 0 1 -24 24h-6"
		fill="none"
		stroke="var(--schatten)"
		stroke-width="16"
		stroke-linecap="round"
	/><path d="M60 46L20 34Q30 74 52 96Z" fill="var(--haut)" /><path
		d="M56 44H162L174 174A24 24 0 0 1 150 200H68A24 24 0 0 1 44 174Z"
		fill="var(--haut)"
	/><path
		d="M134 44H162L174 174A24 24 0 0 1 150 200H112C144 170 146 100 134 44Z"
		fill="var(--schatten)"
	/><path d="M40 42Q110 20 160 45Q110 60 40 42Z" fill="#fff" />
{/snippet}

{#snippet siebtraeger()}
	<rect x="150" y="60" width="66" height="26" rx="13" fill="#6d2f1c" /><path
		d="M28 80H160V132A66 66 0 0 1 28 132Z"
		fill="var(--haut)"
	/><path
		d="M130 80H160V132A66 66 0 0 1 98 198C130 176 136 124 130 80Z"
		fill="var(--schatten)"
	/><rect x="16" y="54" width="156" height="34" rx="14" fill="var(--schatten)" /><path
		d="M34 71H96"
		stroke="#fff"
		stroke-width="7"
		stroke-linecap="round"
		opacity=".7"
	/>
{/snippet}

{#snippet mokka()}
	<path
		d="M160 72h34l-10 62"
		fill="none"
		stroke="#1c1340"
		stroke-width="15"
		stroke-linecap="round"
		stroke-linejoin="round"
	/><path d="M58 62L26 68L62 104Z" fill="var(--haut)" /><path
		d="M50 58H170L154 146H66Z"
		fill="var(--haut)"
	/><path d="M138 58H170L154 146H118Q136 100 138 58Z" fill="var(--schatten)" /><path
		d="M50 58L110 32L170 58Z"
		fill="var(--schatten)"
	/><circle cx="110" cy="28" r="11" fill="#1c1340" /><path
		d="M68 152H152L168 200H52Z"
		fill="var(--haut)"
	/><path d="M126 152H152L168 200H126Z" fill="var(--schatten)" /><path
		d="M62 149H158"
		stroke="#1c1340"
		stroke-width="9"
		stroke-linecap="round"
	/>
{/snippet}

{#snippet croissant()}
	<path
		d="M18 176C4 96 46 32 110 32S216 96 202 176C200 196 178 196 170 176C158 150 138 144 110 144S62 150 50 176C42 196 20 196 18 176Z"
		fill="var(--haut)"
	/><path
		d="M156 46C196 70 210 126 202 176C200 196 178 196 170 176C166 166 160 159 152 154C182 126 176 78 156 46Z"
		fill="var(--schatten)"
	/><path
		d="M62 52Q44 92 58 156M158 52Q176 92 162 156M24 112Q40 118 48 134M196 112Q180 118 172 134"
		fill="none"
		stroke="var(--schatten)"
		stroke-width="7"
		stroke-linecap="round"
	/>
{/snippet}

{#snippet becher()}
	<path d="M44 66H176L160 200H60Z" fill="var(--haut)" /><path
		d="M144 66H176L160 200H118Q146 130 144 66Z"
		fill="var(--schatten)"
	/><rect x="56" y="26" width="108" height="30" rx="12" fill="#fff6ea" /><rect
		x="34"
		y="46"
		width="152"
		height="28"
		rx="13"
		fill="#fff6ea"
	/><path d="M150 46H173A13 13 0 0 1 173 74H150Z" fill="#ffd9c9" />
{/snippet}

{#snippet keks()}
	<path
		d="M152 34A26 26 0 0 0 176 66A24 24 0 0 0 194 94A86 86 0 1 1 152 34Z"
		fill="var(--haut)"
	/><path
		d="M194 94A86 86 0 0 1 116 200C164 176 178 128 176 66A24 24 0 0 0 194 94Z"
		fill="var(--schatten)"
	/><g fill="#6d2f1c">
		<circle cx="58" cy="70" r="8" /><circle cx="112" cy="54" r="9" /><circle
			cx="46"
			cy="146"
			r="8"
		/><circle cx="150" cy="172" r="8" /><circle cx="90" cy="182" r="7" /><circle
			cx="168"
			cy="126"
			r="7"
		/>
	</g>
{/snippet}

<style>
	.koerper {
		--schatten: oklch(from var(--haut) calc(l - 0.11) calc(c + 0.015) h);
	}

	.arm,
	.bein {
		fill: none;
		stroke: var(--glieder);
		stroke-width: 9;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
</style>
