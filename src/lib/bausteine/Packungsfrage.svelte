<script lang="ts">
	import { zeitpunktAlsDatum } from '#lib/datum.ts';
	import { istGleichnamig } from '#lib/gleichnamig.ts';
	import type { Packungsweg } from '#lib/packungsweg.svelte.ts';
	import type { Gefundene } from '#lib/server/bohnenkatalog/index.ts';
	import Knopf from './Knopf.svelte';
	import Rueckfrage from './Rueckfrage.svelte';

	let { weg }: { weg: Packungsweg } = $props();

	const uid = $props.id();
	const frage = $derived('frage' in weg.stand ? weg.stand.frage : undefined);
	const meldung = $derived('meldung' in weg.stand ? weg.stand.meldung : undefined);
	const istZuEnde = $derived(weg.stand.status === 'endet');
	const offene = $derived(frage?.art === 'andere-offen' ? frage.offene : []);
	const eigene = $derived(offene.find(({ id }) => id === frage?.bohne.id));
	const einzige = $derived(eigene ?? (offene.length === 1 ? offene[0] : undefined));
	const titel = $derived.by(() => {
		if (!frage) return '';
		switch (frage.art) {
			case 'aufmachen':
				return `${frage.bohne.name} aufmachen?`;
			case 'andere-offen':
				return einzige ? `Ist ${einzige.name} leer?` : 'Welche Bohne ist leer?';
			case 'leer':
				return `Ist ${frage.bohne.name} leer?`;
			case 'nachgekauft':
				return `${frage.bohne.name} nachgekauft?`;
			default:
				return frage satisfies never;
		}
	});

	function merkmale(bohne: Gefundene): string {
		const { roesterei, geoeffnetAm } = bohne;
		const seit = geoeffnetAm && `offen seit ${zeitpunktAlsDatum(geoeffnetAm)}`;
		return [istGleichnamig(bohne, offene) && roesterei, seit].filter(Boolean).join(', ');
	}

	function nachkaufen(ereignis: SubmitEvent & { currentTarget: HTMLFormElement }) {
		ereignis.preventDefault();
		if (frage?.art !== 'nachgekauft') return;
		const roestdatum = new FormData(ereignis.currentTarget).get('roestdatum');
		void weg.nachkaufen(
			frage,
			typeof roestdatum === 'string' && roestdatum ? roestdatum : undefined
		);
	}
</script>

{#if frage}
	{#key frage}
		<form onsubmit={nachkaufen}>
			<Rueckfrage
				{titel}
				hinweis={frage.art === 'andere-offen' && frage.istNeu
					? 'Inzwischen ist etwas anderes offen.'
					: undefined}
				abbrechen="Zurück"
				onclose={() => weg.schliessen(frage.bohne.id)}
				antworten={istZuEnde ? undefined : antworten}
			>
				{#if frage.art === 'andere-offen' && !istZuEnde}
					{#if eigene}
						<p>Von einer Bohne ist immer nur eine Packung offen.</p>
					{:else if einzige}
						<p>Oder hast du jetzt zwei offen?</p>
					{:else}
						<ul>
							{#each offene as offen (offen.id)}
								<li>
									<button
										type="button"
										aria-disabled={weg.laeuft}
										onclick={() => weg.aufmachen(frage, offen)}
									>
										<b>{offen.name} ist leer</b>
										<span>{merkmale(offen)}</span>
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				{:else if frage.art === 'nachgekauft' && !istZuEnde}
					<label for="{uid}-roestdatum">Röstdatum, wenn du magst</label>
					<input id="{uid}-roestdatum" name="roestdatum" type="date" max="9999-12-31" />
				{/if}
				<div role="alert">
					{#if meldung}<p class="meldung">{meldung}</p>{/if}
				</div>
			</Rueckfrage>
		</form>
	{/key}
{/if}

{#snippet antworten()}
	{#if frage?.art === 'aufmachen'}
		<Knopf gesperrt={weg.laeuft} onclick={() => weg.aufmachen(frage)}>Aufmachen</Knopf>
	{:else if frage?.art === 'andere-offen'}
		{#if einzige}
			<Knopf gesperrt={weg.laeuft} onclick={() => weg.aufmachen(frage, einzige)}>Ja, leer</Knopf>
		{/if}
		{#if !eigene}
			<Knopf leise gesperrt={weg.laeuft} onclick={() => weg.aufmachen(frage)}>
				{einzige ? 'Zwei offen' : 'Keine'}
			</Knopf>
		{/if}
	{:else if frage?.art === 'leer'}
		<Knopf gesperrt={weg.laeuft} onclick={() => weg.leerMelden(frage)}>Ja, leer</Knopf>
	{:else}
		<Knopf type="submit" gesperrt={weg.laeuft}>In den Schrank</Knopf>
	{/if}
{/snippet}

<style>
	ul {
		display: grid;
		gap: 0.75rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	button {
		display: grid;
		gap: 0.25rem;
		width: 100%;
		min-height: 3.5rem;
		padding: 0.875rem 1.25rem;
		border: 0;
		border-radius: 1.5rem;
		background: color-mix(in oklab, var(--tafel), var(--auf-tafel) 11%);
		color: inherit;
		font: inherit;
		text-align: left;
		hyphens: auto;
		overflow-wrap: anywhere;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		& b {
			font: 700 1.25em / 1.1 var(--kopf);
		}
	}

	[aria-disabled='true'] {
		opacity: 0.5;
		cursor: default;
	}

	label {
		display: block;
		margin-bottom: 0.625rem;
	}

	input {
		width: 100%;
		min-width: 0;
		min-height: 3.5rem;
		padding: 0 1.25rem;
		border: 0.1875rem solid currentColor;
		border-radius: 1.75rem;
		background: none;
		color: inherit;
		font: inherit;
	}

	.meldung {
		width: fit-content;
		margin-top: 1rem;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}
</style>
