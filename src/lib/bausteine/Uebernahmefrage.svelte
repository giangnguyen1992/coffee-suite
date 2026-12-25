<script lang="ts">
	import { uhrzeit } from '#lib/datum.ts';
	import { GETRAENKE } from '#lib/getraenke.ts';
	import type { Bestellung, Person } from '#lib/server/rezeptbuch/index.ts';
	import FigurBild from './Figur.svelte';
	import Knopf from './Knopf.svelte';
	import Rueckfrage from './Rueckfrage.svelte';

	type Props = {
		person: Pick<Person, 'name' | 'figur'>;
		bestellung: Bestellung;
		uebernehmen: () => void;
		warten: () => void;
	};

	let { person, bestellung, uebernehmen, warten }: Props = $props();

	let uebernimmt = false;
</script>

<Rueckfrage
	titel="{person.name} ist noch dran. Übernehmen?"
	abbrechen="Warten"
	onclose={() => (uebernimmt ? uebernehmen() : warten())}
>
	<div class="wer">
		{#if person.figur}
			<span><FigurBild figur={person.figur} stimmung="fragt" /></span>
		{/if}
		<p>{GETRAENKE[bestellung.getraenk]}, seit {uhrzeit(bestellung.angetipptAm)}</p>
	</div>
	{#snippet antworten()}
		<form
			method="dialog"
			onsubmit={() => {
				uebernimmt = true;
			}}
		>
			<Knopf type="submit">Übernehmen</Knopf>
		</form>
	{/snippet}
</Rueckfrage>

<style>
	.wer {
		display: flex;
		align-items: center;
		gap: 1.5rem;
	}

	span {
		flex: none;
		padding: clamp(1rem, 2.5dvh, 1.5rem);
		border-radius: 50%;
		background: var(--grund);

		& > :global(.figur) {
			width: clamp(5rem, 14dvh, 8rem);
			aspect-ratio: 1;
		}
	}
</style>
