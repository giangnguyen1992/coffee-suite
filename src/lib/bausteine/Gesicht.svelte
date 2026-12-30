<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Stimmung } from '#lib/figuren.ts';

	let { stimmung }: { stimmung: Stimmung } = $props();

	const GESICHTER: Record<Stimmung, Snippet> = { wartet, laeuft, fragt, sieg, pech, schlaeft };
</script>

<g class="gesicht">{@render GESICHTER[stimmung]()}</g>

{#snippet augen(dx: number, dy: number, pupille: number)}
	{#each [-23, 23] as x (x)}
		<circle cx={x} r="17" fill="#fff" />
		<circle cx={x + dx} cy={dy} r={pupille} fill="#1c1340" />
		<circle class="lid" cx={x} r="18" fill="var(--haut)" />
	{/each}
{/snippet}

{#snippet wartet()}
	{@render augen(0, 0, 9)}
	<path class="strich" d="M-16 32Q0 52 16 32" />
{/snippet}

{#snippet laeuft()}
	{@render augen(4, -7, 9)}
	<ellipse cy="38" rx="10" ry="12" fill="#1c1340" />
{/snippet}

{#snippet fragt()}
	{@render augen(6, -3, 9)}
	<path class="strich" d="M-39 -25L-11 -23M11 -32Q27 -40 41 -28" />
	<path class="strich" d="M-12 40L14 35" />
{/snippet}

{#snippet sieg()}
	<circle cx="-46" cy="25" r="10" fill="#ff8fa6" />
	<circle cx="46" cy="25" r="10" fill="#ff8fa6" />
	<path class="strich" stroke-width="8" d="M-37 5Q-23 -18 -9 5M9 5Q23 -18 37 5" />
	<path d="M-23 23H23A23 25 0 0 1 -23 23Z" fill="#1c1340" />
	<ellipse cy="40" rx="11" ry="6" fill="#ff5f6d" />
{/snippet}

{#snippet pech()}
	{@render augen(0, 3, 5)}
	<path class="strich" d="M-39 -20L-13 -29M39 -20L13 -29" />
	<path class="strich" stroke-width="6" d="M-24 38q6 -10 12 0t12 0t12 0t12 0" />
	<path class="perle" d="M55 -36q14 20 0 26q-14 -6 0 -26z" fill="#4db8ea" />
{/snippet}

{#snippet schlaeft()}
	<path class="strich" d="M-36 0Q-23 15 -10 0M10 0Q23 15 36 0" />
	<circle cy="36" r="7" fill="#1c1340" />
{/snippet}

<style>
	.gesicht {
		stroke-width: 7;
	}

	.strich {
		fill: none;
		stroke: #1c1340;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.perle {
		transform-box: fill-box;
		transform-origin: 50% 0;
	}

	.lid {
		transform-box: fill-box;
		transform-origin: 50% 0;
		transform: scaleY(0);
	}

	@media (prefers-reduced-motion: no-preference) {
		.lid {
			animation: blinzeln 4.6s calc(var(--takt) * -1.7s) infinite;
		}
	}

	@keyframes blinzeln {
		0%,
		94%,
		100% {
			transform: scaleY(0);
		}
		97% {
			transform: scaleY(1);
		}
	}
</style>
