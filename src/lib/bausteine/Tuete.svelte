<script module lang="ts">
	import type { Roestgrad } from '#lib/server/rezeptbuch/index.ts';

	const FARBEN: Record<Roestgrad, { haut: string; muster: string }> = {
		hell: { haut: '#e9a860', muster: '#8a4a1c' },
		mittel: { haut: '#a65a30', muster: '#ffe2b8' },
		dunkel: { haut: '#5b2a1c', muster: '#ffc78f' }
	};
	const TUETE =
		'M70 82L86 60 102 78 118 60 134 78 150 60 166 78 182 60 198 78 214 60 230 78 250 84L258 324A20 20 0 0 1 238 346H82A20 20 0 0 1 62 324Z';

	function streuen(text: string): number {
		return [...text].reduce((summe, zeichen) => (summe * 31 + zeichen.charCodeAt(0)) % 9973, 7);
	}

	function schriftFinden(name: string): { groesse: number; zeilen: number } {
		const woerter = name.split(/\s+/).map((wort) => wort.length);
		const zeilen = name.length > 50 ? 4 : name.length > 24 ? 3 : woerter.length > 1 ? 2 : 1;
		const hoechstens = { 1: 34, 2: 23.5, 3: 16, 4: 11.5 }[zeilen];
		const passend = Math.min(hoechstens, 250 / Math.max(...woerter));
		return passend < 11.5 ? { groesse: 11.5, zeilen: 4 } : { groesse: passend, zeilen };
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import FigurGesicht from './FigurGesicht.svelte';

	type Props = {
		name: string;
		roesterei: string | null;
		roestgrad: Roestgrad;
		schlaeft: boolean;
	};

	let { name, roesterei, roestgrad, schlaeft }: Props = $props();

	const uid = $props.id();
	const MUSTER: Snippet[] = [streifen, punkte, wellen, zacken];
	const streuwert = $derived(streuen(name));
	const muster = $derived(MUSTER[streuwert % MUSTER.length]);
	const farben = $derived(FARBEN[roestgrad]);
	const schrift = $derived(schriftFinden(name));
</script>

<span class="tuete" aria-hidden="true" style:--haut={farben.haut} style:--takt={streuwert % 10}>
	<svg viewBox="0 0 320 400">
		<defs>
			<pattern
				id="{uid}-muster"
				width="24"
				height="18"
				patternUnits="userSpaceOnUse"
				fill="none"
				stroke={farben.muster}
				stroke-width="4.5"
			>
				{@render muster?.()}
			</pattern>
		</defs>
		<ellipse cx="160" cy="362" rx="106" ry="12" fill="#1c134026" />
		<path class="fuesse" d="M126 340V364H110M194 340V364H210" />
		<path d={TUETE} fill="var(--haut)" />
		<path
			d="M66 246H254.5L258 324A20 20 0 0 1 238 346H82A20 20 0 0 1 62 324Z"
			fill="url(#{uid}-muster)"
			opacity=".55"
		/>
		<path d="M70 82H250L251 104H69Z" fill="#0002" />
		<path d="M222 104H251L258 324A20 20 0 0 1 238 346H200C222 290 228 180 222 104Z" fill="#0002" />
		<g transform="translate(160 150) scale(1.25)">
			<FigurGesicht stimmung={schlaeft ? 'schlaeft' : 'wartet'} />
		</g>
	</svg>
	<span class="etikett">
		{#if roesterei}<small class={{ lang: roesterei.length > 15 }}>{roesterei}</small>{/if}
		<b style:--groesse={schrift.groesse} style:-webkit-line-clamp={schrift.zeilen}>{name}</b>
	</span>
</span>

{#snippet streifen()}<path d="M0 8H24" stroke-width="7" />{/snippet}
{#snippet punkte()}<circle cx="8" cy="8" r="4.5" fill={farben.muster} stroke="none" />{/snippet}
{#snippet wellen()}<path d="M0 6Q6 0 12 6T24 6" />{/snippet}
{#snippet zacken()}<path d="M0 12L12 2L24 12" />{/snippet}

<style>
	.tuete {
		--einheit: calc(100cqi / 320);
		position: absolute;
		inset: 0;
		container-type: inline-size;
	}

	svg {
		display: block;
		width: 100%;
	}

	.fuesse {
		fill: none;
		stroke: #1c1340;
		stroke-width: 10;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.etikett {
		position: absolute;
		top: calc(214 * var(--einheit));
		left: calc(76 * var(--einheit));
		display: grid;
		align-content: center;
		width: calc(168 * var(--einheit));
		height: calc(84 * var(--einheit));
		padding: calc(4 * var(--einheit)) calc(8 * var(--einheit));
		overflow: hidden;
		border-radius: calc(16 * var(--einheit));
		background: #fff6ea;
		color: #1c1340;
		text-align: center;
	}

	small,
	b {
		display: -webkit-box;
		margin-top: -1em;
		padding-top: 1em;
		overflow: hidden;
		overflow-wrap: anywhere;
		-webkit-box-orient: vertical;
	}

	small {
		font: 700 calc(12.5 * var(--einheit)) / 1.3 var(--text);
		letter-spacing: 0.12em;
		text-transform: uppercase;
		-webkit-line-clamp: 1;
		line-clamp: 1;
	}

	.lang {
		font-size: calc(9.5 * var(--einheit));
		line-height: 1.25;
		letter-spacing: 0.06em;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}

	b {
		font: 700 calc(var(--groesse) * var(--einheit)) / 1.1 var(--kopf);
	}
</style>
