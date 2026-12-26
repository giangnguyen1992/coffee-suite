<script lang="ts">
	import { tagImMonat } from '#lib/datum.ts';
	import type { Geschmacksstand } from '#lib/server/geschmacksstand.ts';
	import Figur from './Figur.svelte';

	let { stand }: { stand: Geschmacksstand } = $props();

	const ZUERST = 2;

	const uid = $props.id();
	let istAufgeklappt = $state(false);

	const { person, bohnen, steckbrief } = $derived(stand);

	function herkunft({ zahlDerBohnen, geschriebenAm }: NonNullable<typeof steckbrief>): string {
		const anzahl = `${zahlDerBohnen}\u00a0${zahlDerBohnen === 1 ? 'Bohne' : 'Bohnen'}`;
		return `Beruht auf ${anzahl}, ${tagImMonat(geschriebenAm)}.`;
	}
</script>

<section aria-labelledby="{uid}-titel">
	<header>
		<span class="figurbild"><Figur figur={person.figur} still /></span>
		<h2 id="{uid}-titel">Claude über {person.name}</h2>
	</header>
	<div class="blase">
		{#if bohnen.length === 0}
			<p>Noch keine Bohne. Dein erstes Zeugnis legt sie auf die Karte.</p>
		{:else if !steckbrief}
			<p>Noch kein Steckbrief. Sag Claude: „Schreib meinen Steckbrief.“</p>
		{:else}
			{const { ueberschrift, saetze, neuereZeugnisse } = $derived(steckbrief)}
			<h3>{ueberschrift}</h3>
			<p>{saetze.slice(0, ZUERST).join(' ')}</p>
			{#if saetze.length > ZUERST}
				<p id="{uid}-rest" hidden={!istAufgeklappt}>{saetze.slice(ZUERST).join(' ')}</p>
				<button
					type="button"
					aria-expanded={istAufgeklappt}
					aria-controls="{uid}-rest"
					onclick={() => (istAufgeklappt = !istAufgeklappt)}
				>
					{istAufgeklappt ? 'Weniger' : 'Ganz lesen'}
				</button>
			{/if}
			<p class="herkunft">
				{herkunft(steckbrief)}
				{#if neuereZeugnisse > 0}
					<b>
						{neuereZeugnisse === 1
							? '1\u00a0Zeugnis ist'
							: `${neuereZeugnisse}\u00a0Zeugnisse sind`} neuer.
					</b>
					Sag Claude: „Schreib meinen Steckbrief neu.“
				{/if}
			</p>
		{/if}
	</div>
</section>

<style>
	header {
		display: flex;
		align-items: end;
		gap: 0.75rem;
		padding-left: 0.75rem;
	}

	.figurbild > :global(.figur) {
		height: clamp(4rem, 3.2rem + 2.6vw, 6rem);
	}

	h2 {
		margin: 0 0 0.75rem;
		font: 700 clamp(1.1875rem, 1rem + 0.8vw, 1.625rem) / 1.1 var(--kopf);
	}

	.blase {
		position: relative;
		display: grid;
		justify-items: start;
		gap: 0.75rem;
		margin-top: 0.75rem;
		padding: clamp(1rem, 0.7rem + 1.3vw, 1.75rem);
		border-radius: clamp(1.5rem, 1.2rem + 1.2vw, 2.25rem);
		background: var(--tafel);
		color: var(--auf-tafel);
		overflow-wrap: anywhere;

		&::before {
			content: '';
			position: absolute;
			bottom: 100%;
			left: 2.25rem;
			width: 1.75rem;
			height: 0.75rem;
			background: inherit;
			clip-path: polygon(50% 0, 100% 101%, 0 101%);
			translate: 0 0.0625rem;
		}
	}

	h3 {
		margin: 0;
		font: 700 clamp(1.625rem, 1.2rem + 1.5vw, 2.375rem) / 1.05 var(--kopf);
		text-wrap: balance;
	}

	button {
		min-height: 2.75rem;
		padding: 0;
		border: 0;
		background: none;
		color: inherit;
		font: inherit;
		font-weight: 800;
		text-decoration: underline;
		text-decoration-thickness: 0.125em;
		text-underline-offset: 0.2em;
		cursor: pointer;
		touch-action: manipulation;

		&:focus-visible {
			outline-color: currentColor;
		}
	}

	.herkunft {
		font-size: 0.875em;
	}
</style>
