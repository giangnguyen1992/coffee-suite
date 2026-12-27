<script lang="ts">
	import { MINUTE } from '#lib/dauer.ts';
	import { uhrzeit } from '#lib/datum.ts';
	import type { Person } from '#lib/server/rezeptbuch/index.ts';
	import FigurBild from './Figur.svelte';

	let { personen }: { personen: Pick<Person, 'kuerzel' | 'figur'>[] } = $props();

	let jetzt = $state.raw(new Date());

	$effect(weiterlaufen);

	function weiterlaufen() {
		const bisZurVollenMinute = MINUTE - (jetzt.getTime() % MINUTE);
		const wecker = setTimeout(() => {
			jetzt = new Date();
		}, bisZurVollenMinute);
		return () => clearTimeout(wecker);
	}
</script>

<div class="ruhe">
	<p class="uhr">{uhrzeit(jetzt)}</p>
	<div class="schlafende">
		{#each personen as { kuerzel, figur } (kuerzel)}
			{#if figur}<FigurBild {figur} stimmung="schlaeft" gleit={kuerzel} />{/if}
		{/each}
		<p class="zz" aria-hidden="true">Z<small>z</small></p>
	</div>
	<button
		type="button"
		{@attach (knopf: HTMLButtonElement) => knopf.focus({ preventScroll: true })}
	>
		Antippen zum Aufwecken
	</button>
</div>

<style>
	.ruhe {
		--glieder: color-mix(in oklab, var(--band), var(--kurve-alt) 55%);
		position: fixed;
		inset: 0;
		z-index: 2;
		display: grid;
		place-content: center;
		justify-items: center;
		gap: clamp(2.5rem, 7dvh, 4rem);
		overflow: clip;
		color-scheme: dark;
		color: var(--tinte);
		isolation: isolate;
		cursor: pointer;
		touch-action: manipulation;
	}

	.ruhe::before {
		content: '';
		position: absolute;
		inset: 0;
		z-index: -1;
		background: var(--band);
	}

	.uhr {
		font: 700 clamp(7.5rem, min(4.6rem + 11.5vw, 30dvh), 13rem) / 0.8 var(--kopf);
	}

	.schlafende {
		position: relative;
		display: flex;
		gap: clamp(0.25rem, 3.2vw, 2.75rem);

		& > :global(.figur) {
			height: clamp(7rem, min(3.9rem + 12.6vw, 30dvh), 14.5rem);
		}
	}

	.zz {
		position: absolute;
		right: 0;
		bottom: 100%;
		font: 700 clamp(3rem, 1.9rem + 4.4vw, 5.5rem) / 0.6 var(--kopf);
		translate: 85% 0;
	}

	small {
		font-size: 0.5em;
	}

	button {
		min-height: 3rem;
		padding: 0 1rem;
		border: 0;
		border-radius: 1.5rem;
		background: none;
		color: inherit;
		font: 600 clamp(1.125rem, 0.9rem + 0.95vw, 1.625rem) / 1.2 var(--text);
		cursor: pointer;
	}

	@media (prefers-reduced-motion: no-preference) {
		.ruhe::before {
			animation: nacht 1.5s ease-in-out;
		}

		.uhr,
		.zz,
		button {
			animation: nacht 0.8s 0.9s backwards;
		}
	}

	@keyframes nacht {
		from {
			opacity: 0;
		}
	}
</style>
