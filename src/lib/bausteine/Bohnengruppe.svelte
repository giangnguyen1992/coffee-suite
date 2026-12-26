<script lang="ts">
	import { tick } from 'svelte';
	import { KAUFURTEILE, stelleInWorten } from '#lib/geschmackssaetze.ts';
	import type { Kaufurteil } from '#lib/server/geschmack/index.ts';
	import type { Geschmacksbohne } from '#lib/server/geschmacksstand.ts';
	import Bohnenbild from './Bohnenbild.svelte';
	import Krone from './Krone.svelte';

	type Props = {
		kaufurteil: Kaufurteil;
		bohnen: Geschmacksbohne[];
		gewaehlt: number | undefined;
		waehlen: (bohneId: number) => void;
	};

	let { kaufurteil, bohnen, gewaehlt, waehlen }: Props = $props();

	const ZUERST = 6;

	let zeigtAlle = $state(false);

	const istGekroent = ({ istTraumbohne }: Geschmacksbohne) =>
		istTraumbohne && kaufurteil === 'immer-wieder';
	const sortierte = $derived([
		...bohnen.filter(istGekroent),
		...bohnen.filter((bohne) => !istGekroent(bohne))
	]);
	const gezeigte = $derived(zeigtAlle ? sortierte : sortierte.slice(0, ZUERST));

	async function umschalten(knopf: HTMLElement) {
		zeigtAlle = !zeigtAlle;
		await tick();
		if (!zeigtAlle) knopf.scrollIntoView({ block: 'nearest' });
	}
</script>

<section aria-labelledby="gruppe-{kaufurteil}">
	<h2 id="gruppe-{kaufurteil}">{KAUFURTEILE[kaufurteil]} <small>{bohnen.length}</small></h2>
	<ul>
		{#each gezeigte as bohne (bohne.bohneId)}
			{const { bohneId, bohne: name, stelle, karte } = $derived(bohne)}
			<li>
				<button
					class="bohne"
					type="button"
					aria-pressed={bohneId === gewaehlt}
					onclick={() => waehlen(bohneId)}
				>
					<span class="tuete">
						<Bohnenbild bohne={karte} laden="lazy" />
						{#if istGekroent(bohne)}<span class="krone"><Krone /></span>{/if}
					</span>
					<span>
						<b>{name}</b>
						{#if istGekroent(bohne)}<span class="versteckt">Traumbohne</span>{/if}
						<small>{stelleInWorten(stelle)}</small>
					</span>
				</button>
			</li>
		{/each}
	</ul>
	{#if bohnen.length > ZUERST}
		<button
			class="alle"
			type="button"
			aria-expanded={zeigtAlle}
			onclick={({ currentTarget }) => void umschalten(currentTarget)}
		>
			{zeigtAlle ? 'Weniger' : `Alle ${bohnen.length} zeigen`}
		</button>
	{/if}
</section>

<style>
	section {
		min-width: 0;
	}

	h2 {
		margin: 0 0 0.75rem;
		font: 700 clamp(1.5rem, 1.2rem + 1.2vw, 2.125rem) / 1 var(--kopf);

		& small {
			font-size: 0.7em;
		}
	}

	ul {
		display: grid;
		gap: 0.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	button {
		border: 0;
		color: inherit;
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.bohne {
		display: flex;
		align-items: center;
		gap: 0.875rem;
		width: 100%;
		min-width: 0;
		padding: 0.5rem 1rem 0.5rem 0.625rem;
		border-radius: 1.5rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		line-height: 1.15;
		text-align: left;
		overflow-wrap: anywhere;

		&[aria-pressed='true'] {
			box-shadow: inset 0 0 0 0.1875rem currentColor;
		}

		& b,
		& small {
			display: block;
		}

		& small {
			font-size: 0.875em;
		}
	}

	.tuete {
		--bildecken: 0.625rem;
		position: relative;
		flex: none;
		width: 3rem;
		margin-top: 0.25rem;
	}

	.krone {
		position: absolute;
		bottom: 82%;
		left: 17%;
		width: 66%;
	}

	.versteckt {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	.alle {
		min-height: 3rem;
		padding: 0 0.625rem;
		background: none;
		font-weight: 800;
		text-decoration: underline;
		text-decoration-thickness: 0.125em;
		text-underline-offset: 0.2em;
	}
</style>
