<script lang="ts">
	import { GETRAENKE, REIHENFOLGE } from '#lib/getraenke.ts';
	import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';
	import type { OffeneBohne, Stand } from '#lib/server/theke/index.ts';
	import Gefaess from './Gefaess.svelte';

	type Props = {
		person: Stand['personen'][number];
		bohnen: OffeneBohne[];
		vorgewaehlte: number;
		gedrueckt: Getraenk | undefined;
		tippen: (getraenk: Getraenk, bohneId: number) => void;
	};

	let { person, bohnen, vorgewaehlte, gedrueckt, tippen }: Props = $props();

	const uid = $props.id();
	let selbstGewaehlt = $state<number>();
	let beimErstenTipp = $state.raw<{ letztes: Getraenk | null }>();

	const bohneId = $derived(
		[selbstGewaehlt, vorgewaehlte].find((id) => bohnen.some((bohne) => bohne.id === id)) ??
			person.letzteBohneId
	);
	const letztes = $derived(beimErstenTipp ? beimErstenTipp.letztes : person.letztesGetraenk);
	const vorn = $derived(letztes ?? 'flat-white');
	const reihe = $derived([vorn, ...REIHENFOLGE.filter((getraenk) => getraenk !== vorn)]);

	function antippen(getraenk: Getraenk) {
		if (typeof bohneId !== 'number') return;
		beimErstenTipp ??= { letztes };
		tippen(getraenk, bohneId);
	}
</script>

{#if bohnen.length > 1}
	<div class="bohnen" role="group" aria-labelledby="{uid}-bohnen">
		<p id="{uid}-bohnen">Welche Bohne?</p>
		{#each bohnen as { id, name, roesterei } (id)}
			<button
				type="button"
				aria-pressed={id === bohneId}
				onclick={() => {
					selbstGewaehlt = id;
				}}
			>
				<b>{name}</b>
				{#if roesterei}<span>{roesterei}</span>{/if}
			</button>
		{/each}
	</div>
{/if}
<div class={['getraenke', { gedrueckt }]}>
	{#each reihe as getraenk (getraenk)}
		<button
			type="button"
			style:--farbe="var(--g{REIHENFOLGE.indexOf(getraenk) + 1})"
			aria-pressed={getraenk === gedrueckt}
			aria-disabled={bohneId === null}
			onclick={() => antippen(getraenk)}
		>
			<span class="bild">
				<Gefaess {getraenk} />
				<span class="name">
					{GETRAENKE[getraenk]}
					{#if getraenk === letztes}<small>wie letztes Mal</small>{/if}
				</span>
			</span>
		</button>
	{/each}
</div>

<style>
	button {
		padding: 0;
		border: 0;
		background: none;
		color: var(--auf-g);
		text-align: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.bohnen {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.625rem;
		margin-bottom: 1rem;
		font-weight: 700;

		& p {
			flex-basis: 100%;
		}

		& button {
			display: grid;
			align-content: center;
			max-width: 100%;
			min-height: 3.5rem;
			padding: 0.375rem 1.375rem;
			border-radius: 1.75rem;
			background: var(--tafel);
			color: var(--auf-tafel);
			font: 600 0.875em / 1.15 var(--text);
			overflow-wrap: anywhere;
		}

		& b {
			font: 700 1.25em / 1.1 var(--kopf);
		}

		& [aria-pressed='true'] {
			background: var(--haupt);
			color: var(--auf-haupt);
		}
	}

	.getraenke {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.75rem;

		& button {
			--ecken: 1.75rem;
			border-radius: var(--ecken);
			font: 700 clamp(1.0625rem, 0.75rem + 1.25vw, 1.875rem) / 1 var(--kopf);
		}

		& button:first-child {
			grid-column: 1 / -1;
			font-size: clamp(2rem, 1.6rem + 1.6vw, 3rem);
		}
	}

	.bild {
		display: grid;
		justify-items: center;
		align-content: space-between;
		gap: 0.5rem;
		height: 100%;
		min-height: clamp(7.75rem, 5.9rem + 7.5vw, 11.5rem);
		padding: 0.75rem 0.25rem 1rem;
		border-radius: var(--ecken);
		background: var(--farbe);
		box-shadow: 0 0.5rem color-mix(in oklab, var(--farbe), var(--tief) 34%);
		pointer-events: none;

		& > :global(svg) {
			height: clamp(3.5rem, 2.3rem + 4.8vw, 6rem);
		}
	}

	:first-child > .bild {
		grid-template-columns: auto auto;
		align-items: center;
		align-content: center;
		justify-content: space-evenly;
		padding-inline: 1rem;

		& > :global(svg) {
			height: clamp(5.5rem, 4.4rem + 4.4vw, 8.75rem);
		}
	}

	.name {
		display: grid;
		gap: 0.375rem;
	}

	small {
		font: 600 max(1rem, 0.5em) / 1.1 var(--text);
	}

	[aria-disabled='true'] {
		cursor: default;
	}

	[aria-disabled='true'] .bild,
	.gedrueckt [aria-pressed='false'] .bild {
		opacity: 0.35;
	}

	.getraenke [aria-pressed='true'] .bild,
	.getraenke button:active:not([aria-disabled='true']) .bild {
		transform: translateY(0.375rem);
		box-shadow: 0 0.125rem color-mix(in oklab, var(--farbe), var(--tief) 34%);
	}

	@media (width >= 700px) {
		.bohnen p {
			flex-basis: auto;
			margin-right: 0.5rem;
		}

		.getraenke {
			grid-template-columns: 1.95fr 1fr 1fr 1fr;
			gap: 1.25rem;

			& button {
				--ecken: 2.25rem;
			}

			& button:first-child {
				grid-column: auto;
			}
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.bild {
			transition:
				transform 0.1s,
				opacity 0.25s;
		}
	}
</style>
