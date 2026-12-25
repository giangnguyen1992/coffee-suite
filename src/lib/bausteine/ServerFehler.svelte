<script lang="ts">
	import { onMount } from 'svelte';
	import { neuLaden } from '#lib/gesperrt.ts';
	import { notzettel } from '#lib/notzettel.svelte.ts';
	import { verbindung } from '#lib/verbindung.svelte.ts';
	import Knopf from './Knopf.svelte';
	import Notzettel from './Notzettel.svelte';
	import Patzer from './Patzer.svelte';

	const PAUSE = 10_000;

	let istOffen = true;
	let warWeg = false;
	let vergeblich = $state(false);

	onMount(() => {
		const takt = setInterval(versuchen, PAUSE);
		return () => {
			clearInterval(takt);
			istOffen = false;
		};
	});
	$effect(nachDemAusfallNeuLaden);

	function nachDemAusfallNeuLaden() {
		if (verbindung.istWeg) warWeg = true;
		else if (warWeg) void neuLaden();
	}

	async function versuchen() {
		const antwortet = await verbindung.nachsehen();
		if (antwortet && istOffen) await neuLaden();
		return antwortet;
	}

	async function jetztVersuchen() {
		vergeblich = false;
		vergeblich = !(await versuchen());
	}
</script>

<svelte:head>
	{#if verbindung.istWeg && notzettel.stand}<title>Keine Verbindung · Bohnzo</title>{/if}
</svelte:head>

{#if verbindung.istWeg && notzettel.stand}
	<Notzettel stand={notzettel.stand} />
{:else}
	<Patzer
		art="stecker"
		titel="Der Server antwortet nicht"
		text="Die App versucht es gleich noch einmal."
	>
		<Knopf onclick={jetztVersuchen}>Jetzt versuchen</Knopf>
		<p role="status">{vergeblich ? 'Noch keine Antwort.' : ''}</p>
	</Patzer>
{/if}

<style>
	p {
		min-height: 1.3em;
		margin-top: 1.25rem;
	}
</style>
