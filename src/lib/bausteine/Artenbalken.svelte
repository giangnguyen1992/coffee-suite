<script module lang="ts">
	import { aufzaehlung } from '#lib/aufzaehlung.ts';
	import type { Postcard } from '#lib/server/beanCatalog/index.ts';

	type Anteile = NonNullable<Postcard['species']>;

	export function artenInWorten(anteile: Anteile): string {
		return aufzaehlung.format(
			artenVon(anteile).map(({ name, anteil }) => `${anteil}\u00a0% ${name}`)
		);
	}

	function artenVon({ arabica, robusta, other: andere }: Anteile) {
		return [
			{ art: 'arabica', name: 'Arabica', anteil: arabica },
			{ art: 'robusta', name: 'Robusta', anteil: robusta },
			...(andere === undefined ? [] : [{ art: 'andere', name: 'Andere', anteil: andere }])
		];
	}
</script>

<script lang="ts">
	let { arten }: { arten: Anteile } = $props();

	const gezeigte = $derived(artenVon(arten));
</script>

<div class="arten">
	<div class="balken">
		{#each gezeigte.filter(({ anteil }) => anteil > 0) as { art, anteil } (art)}
			<i class={art} style:flex-grow={anteil}></i>
		{/each}
	</div>
	{#each gezeigte as { art, name, anteil } (art)}
		<p>
			<i class={art}></i>
			{name}
			<strong>{anteil}&nbsp;%</strong>
		</p>
	{/each}
</div>

<style>
	.arten {
		display: grid;
		gap: 0.5em;
	}

	.balken {
		display: flex;
		gap: 0.125em;
		height: 4.5em;
		margin-bottom: 0.25em;
		overflow: hidden;
		border-radius: 0.75em;

		& i {
			flex: 1 0 0;
			min-width: 0.375em;
		}
	}

	p {
		display: flex;
		align-items: center;
		gap: 0.5em;

		& i {
			width: 1.125em;
			height: 1.125em;
			border-radius: 0.3em;
		}
	}

	strong {
		margin-left: auto;
		font: 700 2.25em / 1 var(--kopf);
	}

	.arabica {
		background: var(--karton-rot);
	}

	.robusta {
		background: var(--auf-haupt);
	}

	.andere {
		background: var(--kaffee);
	}
</style>
