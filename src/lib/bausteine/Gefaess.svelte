<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';

	let { getraenk }: { getraenk: Getraenk } = $props();

	const GEFAESSE: Record<Getraenk, { ausschnitt: string; bild: Snippet }> = {
		'flat-white': { ausschnitt: '0 20 230 200', bild: flatWhite },
		cappuccino: { ausschnitt: '0 4 230 216', bild: cappuccino },
		latte: { ausschnitt: '10 0 200 224', bild: latte },
		espresso: { ausschnitt: '0 40 230 180', bild: espresso }
	};
	const { ausschnitt, bild } = $derived(GEFAESSE[getraenk]);
</script>

<svg viewBox={ausschnitt} aria-hidden="true">{@render bild()}</svg>

{#snippet grosseTasse()}
	<path
		d="M176 92h10a24 24 0 0 1 0 52h-18"
		fill="none"
		stroke="#cfd6ee"
		stroke-width="17"
		stroke-linecap="round"
	/><path d="M36 70H184V118A74 72 0 0 1 36 118Z" fill="#fff" /><path
		d="M156 70H184V118A74 72 0 0 1 116 190C148 168 160 120 156 70Z"
		fill="#dfe4f5"
	/>
{/snippet}

{#snippet flatWhite()}
	{@render grosseTasse()}
	<ellipse cx="110" cy="70" rx="74" ry="17" fill="#fff" /><ellipse
		cx="110"
		cy="70"
		rx="63"
		ry="12"
		fill="#b9774f"
	/><path d="M110 79c-16-6-22-12-10-15 5-1 8 1 10 3 2-2 5-4 10-3 12 3 6 9-10 15z" fill="#fff6ea" />
{/snippet}

{#snippet cappuccino()}
	<path d="M44 72Q40 34 78 40Q92 14 122 32Q160 22 162 52Q182 56 176 74Z" fill="#fff6ea" /><g
		fill="#6d2f1c"
	>
		<circle cx="86" cy="54" r="4" /><circle cx="112" cy="46" r="5" /><circle
			cx="138"
			cy="58"
			r="4"
		/><circle cx="104" cy="62" r="3" />
	</g>
	{@render grosseTasse()}
{/snippet}

{#snippet latte()}
	<path d="M58 16H162L150 176A16 16 0 0 1 134 190H86A16 16 0 0 1 70 176Z" fill="#fff6ea" /><path
		d="M60.5 50H159.5L154 122Q110 138 66 122Z"
		fill="#b9774f"
	/><path d="M65 116Q110 134 155 116L154 128Q110 146 66 128Z" fill="#dcae8c" /><path
		d="M134 16H162L150 176A16 16 0 0 1 134 190H112C130 150 136 80 134 16Z"
		fill="#1c13401c"
	/><path d="M58 16H162" stroke="#fff" stroke-width="9" stroke-linecap="round" />
{/snippet}

{#snippet espresso()}
	<path
		d="M160 108h8a18 18 0 0 1 0 38h-14"
		fill="none"
		stroke="#cfd6ee"
		stroke-width="14"
		stroke-linecap="round"
	/><path d="M52 90H164V126A56 58 0 0 1 52 126Z" fill="#fff" /><path
		d="M142 90H164V126A56 58 0 0 1 112 184C136 166 146 130 142 90Z"
		fill="#dfe4f5"
	/><ellipse cx="108" cy="90" rx="56" ry="13" fill="#fff" /><ellipse
		cx="108"
		cy="90"
		rx="46"
		ry="9"
		fill="#6d2f1c"
	/><path
		d="M76 90q16-7 40-4"
		stroke="#d99a5b"
		stroke-width="5"
		fill="none"
		stroke-linecap="round"
	/>
{/snippet}

<style>
	svg {
		display: block;
		overflow: visible;
	}
</style>
