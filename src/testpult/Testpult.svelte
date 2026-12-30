<script lang="ts">
	import { tick } from 'svelte';
	import Figur from '#lib/bausteine/Figur.svelte';
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import Winkel from '#lib/bausteine/Winkel.svelte';
	import {
		FIGUREN,
		MACKEN,
		STIMMUNGEN,
		type Figur as Figurname,
		type Stimmung
	} from '#lib/figuren.ts';
	import { BEISPIELSTAENDE } from './beispielstaende';
	import Fellowpult from './Fellowpult.svelte';
	import { laden } from './testpult.remote';
	import Waagenpult from './Waagenpult.svelte';
	import Waehler from './Waehler.svelte';

	type Ladevorgang = { status: 'laeuft' | 'geladen' | 'gescheitert'; name: string };

	const STIMMUNGSNAMEN: Record<Stimmung, string> = {
		wartet: 'Wartet',
		laeuft: 'Shot läuft',
		fragt: 'Duell-Frage',
		sieg: 'Duell gewonnen',
		pech: 'Shot verunglückt',
		schlaeft: 'Tablet ruht'
	};

	let ladevorgang = $state<Ladevorgang>();
	let stimmung = $state<Stimmung>('wartet');
	let vorgefuehrt = $state<{ figur: Figurname; macke: string }>();
	let vorfuehruhr: ReturnType<typeof setTimeout> | undefined;

	async function vorfuehren(figur: Figurname, macke: string) {
		clearTimeout(vorfuehruhr);
		vorgefuehrt = undefined;
		await tick();
		stimmung = 'wartet';
		vorgefuehrt = { figur, macke };
		vorfuehruhr = setTimeout(() => (vorgefuehrt = undefined), MACKEN[figur][macke]);
	}

	async function standLaden({ stand, name }: (typeof BEISPIELSTAENDE)[number]) {
		if (ladevorgang?.status === 'laeuft') return;
		ladevorgang = { status: 'laeuft', name };
		try {
			await laden(stand);
			ladevorgang = { status: 'geladen', name };
		} catch {
			ladevorgang = { status: 'gescheitert', name };
		}
	}
</script>

<svelte:head>
	<title>Testpult</title>
</svelte:head>

<div class="testpult">
	<h1>Testpult</h1>

	<section aria-labelledby="staende">
		<h2 id="staende">Beispielstände</h2>
		<p>Laden ersetzt alles, was in der Datenbank steht.</p>
		<ul class="staende">
			{#each BEISPIELSTAENDE as beispiel (beispiel.stand)}
				<li>
					<Knopf sanft klein onclick={() => standLaden(beispiel)}>{beispiel.name}</Knopf>
					<p>{beispiel.enthaelt}</p>
				</li>
			{/each}
		</ul>
		<div class="ergebnis">
			<p role="status">
				{#if ladevorgang?.status === 'laeuft'}
					„{ladevorgang.name}“ lädt …
				{:else if ladevorgang?.status === 'geladen'}
					„{ladevorgang.name}“ ist geladen.
				{:else if ladevorgang?.status === 'gescheitert'}
					Bei „{ladevorgang.name}“ ging etwas schief. Lade ihn noch einmal.
				{/if}
			</p>
			<a href="/">Zum Start<Winkel /></a>
		</div>
	</section>

	<Waagenpult />

	<Fellowpult />

	<section aria-labelledby="schau">
		<h2 id="schau">Figurenschau</h2>
		<Waehler
			name="Stimmung"
			optionen={STIMMUNGEN.map((wert) => ({ wert, name: STIMMUNGSNAMEN[wert] }))}
			bind:wert={stimmung}
		/>
		<ul class="schau">
			{#each FIGUREN as { figur, name } (figur)}
				<li>
					<Figur
						{figur}
						{stimmung}
						macke={vorgefuehrt?.figur === figur ? vorgefuehrt.macke : undefined}
					/>
					{name}
					<span class="macken">
						{#each Object.keys(MACKEN[figur]) as macke (macke)}
							<Knopf leise klein onclick={() => vorfuehren(figur, macke)}>{macke}</Knopf>
						{/each}
					</span>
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
			display: inline-flex;
			align-items: center;
			gap: 0.25rem;
			min-height: 2.75rem;
			color: inherit;
			text-decoration: none;
		}
	}

	.schau {
		grid-template-columns: repeat(auto-fill, minmax(clamp(7rem, 16vw, 15rem), 1fr));
		padding-top: 1.5rem;
		text-align: center;
		font: 600 1.25rem var(--kopf);

		& li {
			display: grid;
			align-content: start;
			gap: 0.75rem;
		}
	}

	.macken {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.375rem;
	}
</style>
