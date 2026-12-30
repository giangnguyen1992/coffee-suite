<script module lang="ts">
	import type { RadarChart } from '#lib/server/beanCatalog/index.ts';

	const STUFEN = ['nicht', 'leise', 'deutlich', 'prägend'];
	const ECKEN = [
		{ ecke: 'chocolaty', name: 'Schokoladig', x: 0, y: -1, schrift: -74 },
		{ ecke: 'sweetness', name: 'Süße', x: 1, y: -0.5, schrift: -42 },
		{ ecke: 'fruity', name: 'Fruchtig', x: 1, y: 0.5, schrift: 52 },
		{ ecke: 'acidity', name: 'Säure', x: 0, y: 1, schrift: 83 },
		{ ecke: 'bitterness', name: 'Herb', x: -1, y: 0.5, schrift: 52 },
		{ ecke: 'body', name: 'Körper', x: -1, y: -0.5, schrift: -42 }
	] as const;

	export function netzInWorten(netz: RadarChart): string {
		return ECKEN.map(({ ecke, name }) => `${name} ${STUFEN[netz[ecke]]}`).join(', ');
	}
</script>

<script lang="ts">
	type Props = { netz: RadarChart; nurGrob?: boolean };

	let { netz, nurGrob = false }: Props = $props();

	const HALBE_BREITE = Math.sqrt(3) / 2;
	const INNENKREIS = 6;
	const RINGABSTAND = 20;
	const RINGE = [1, 2, 3];
	const AUSSEN = radiusVon(3);

	const spitzen = $derived(ECKEN.map((ecke) => ({ ...lageVon(ecke, netz[ecke.ecke]), ...ecke })));

	function radiusVon(stufe: number): number {
		return INNENKREIS + RINGABSTAND * stufe;
	}

	function lageVon({ x, y }: { x: number; y: number }, stufe: number) {
		const radius = radiusVon(stufe);
		return { cx: x * HALBE_BREITE * radius, cy: y * radius };
	}

	function vieleck(lagen: { cx: number; cy: number }[]): string {
		return lagen.map(({ cx, cy }) => `${cx},${cy}`).join(' ');
	}
</script>

<svg class={{ grob: nurGrob }} viewBox="-108 -84 216 170" aria-hidden="true">
	{#each RINGE as stufe (stufe)}
		<polygon
			class={{ aussen: stufe === 3 }}
			points={vieleck(ECKEN.map((ecke) => lageVon(ecke, stufe)))}
		/>
	{/each}
	{#each ECKEN as { ecke, name, x, y, schrift } (ecke)}
		<line x2={x * HALBE_BREITE * AUSSEN} y2={y * AUSSEN} />
		<text x={x * 52} y={schrift} text-anchor={x === 0 ? 'middle' : x > 0 ? 'start' : 'end'}>
			{name}
		</text>
	{/each}
	<polygon class="form" points={vieleck(spitzen)} />
	{#each spitzen as { ecke, cx, cy } (ecke)}
		{#if netz[ecke] > 0}<circle {cx} {cy} r="2.6" />{/if}
	{/each}
</svg>

<style>
	svg {
		display: block;
		overflow: visible;
	}

	polygon,
	line {
		fill: none;
		stroke: currentColor;
		stroke-opacity: 0.3;
	}

	line {
		stroke-width: 0.75;
	}

	.aussen {
		stroke-opacity: 0.55;
		stroke-width: 1.25;
	}

	.form {
		fill: var(--karton-koralle);
		fill-opacity: 0.5;
		stroke: var(--karton-rot);
		stroke-opacity: 1;
		stroke-width: 2.5;
		stroke-linejoin: round;
	}

	.grob .form {
		fill-opacity: 0.3;
		stroke-dasharray: 5 3.5;
	}

	circle {
		fill: var(--karton-rot);
	}

	text {
		fill: currentColor;
		font: 700 12.5px / 1 var(--kopf);
	}
</style>
