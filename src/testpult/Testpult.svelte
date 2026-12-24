<script lang="ts">
	import Figur from '#lib/bausteine/Figur.svelte';
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import { FIGUREN, STIMMUNGEN, type Stimmung } from '#lib/figuren.ts';
	import { BEISPIELSTAENDE } from './beispielstaende';
	import { laden } from './testpult.remote';

	type Auftrag = { status: 'laeuft' | 'geladen' | 'gescheitert'; name: string };

	const STIMMUNGSNAMEN: Record<Stimmung, string> = {
		wartet: 'Wartet',
		laeuft: 'Shot läuft',
		fragt: 'Duell-Frage',
		sieg: 'Duell gewonnen',
		pech: 'Shot verunglückt',
		schlaeft: 'Tablet ruht'
	};

	let auftrag = $state<Auftrag>();
	let stimmung = $state<Stimmung>('wartet');

	async function standLaden({ stand, name }: (typeof BEISPIELSTAENDE)[number]) {
		if (auftrag?.status === 'laeuft') return;
		auftrag = { status: 'laeuft', name };
		try {
			await laden(stand);
			auftrag = { status: 'geladen', name };
		} catch {
			auftrag = { status: 'gescheitert', name };
		}
	}
</script>

<svelte:head>
	<title>Testpult · Bohnzo</title>
</svelte:head>

<div class="testpult">
	<h1>Testpult</h1>

	<section aria-labelledby="staende">
		<h2 id="staende">Beispielstände</h2>
		<p>Laden ersetzt alles, was in der Datenbank steht.</p>
		<ul class="staende">
			{#each BEISPIELSTAENDE as beispiel (beispiel.stand)}
				<li>
					<Knopf onclick={() => standLaden(beispiel)}>{beispiel.name}</Knopf>
					<p>Heute: {beispiel.heute}</p>
					<p>Kommt noch: {beispiel.spaeter}</p>
				</li>
			{/each}
		</ul>
		<div class="ergebnis">
			<p role="status">
				{#if auftrag?.status === 'laeuft'}
					„{auftrag.name}“ lädt …
				{:else if auftrag?.status === 'geladen'}
					„{auftrag.name}“ ist geladen.
				{:else if auftrag?.status === 'gescheitert'}
					Bei „{auftrag.name}“ ging etwas schief. Lade ihn noch einmal.
				{/if}
			</p>
			<a href="/">Zum Start</a>
		</div>
	</section>

	<section aria-labelledby="schau">
		<h2 id="schau">Figurenschau</h2>
		<div class="stimmungen">
			{#each STIMMUNGEN as wahl (wahl)}
				<button type="button" aria-pressed={wahl === stimmung} onclick={() => (stimmung = wahl)}>
					{STIMMUNGSNAMEN[wahl]}
				</button>
			{/each}
		</div>
		<ul class="schau">
			{#each FIGUREN as { figur, name } (figur)}
				<li>
					<Figur {figur} {stimmung} />
					{name}
				</li>
			{/each}
		</ul>
	</section>
</div>

<style>
	.testpult {
		display: grid;
		align-content: start;
		gap: 2.5rem;
		padding: 1.5rem var(--rand) 4rem;
	}

	section {
		display: grid;
		gap: 1rem;
		min-width: 0;
	}

	h2 {
		margin: 0;
		font: 700 var(--groesse-knopf) / 1.1 var(--kopf);
	}

	ul {
		display: grid;
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.staende {
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 20rem), 1fr));
		font-size: 1.125rem;

		& p {
			margin-top: 0.75rem;
		}
	}

	.ergebnis {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 2rem;
		min-height: 3rem;

		& a {
			color: inherit;
		}
	}

	.stimmungen {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;

		& button {
			min-height: 3rem;
			padding: 0 1.25rem;
			border: 0.1875rem solid currentColor;
			border-radius: 3rem;
			background: none;
			color: inherit;
			font: 700 1.125rem var(--text);
			cursor: pointer;
		}

		& [aria-pressed='true'] {
			background: var(--haupt);
			color: var(--auf-haupt);
		}
	}

	.schau {
		grid-template-columns: repeat(auto-fill, minmax(clamp(7rem, 16vw, 15rem), 1fr));
		padding-top: 1.5rem;
		text-align: center;
		font: 600 1.25rem var(--kopf);

		& li {
			display: grid;
			gap: 0.75rem;
		}
	}
</style>
