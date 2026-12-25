<script lang="ts">
	import { onMount } from 'svelte';
	import { neuLaden } from '#lib/gesperrt.ts';
	import Knopf from './Knopf.svelte';
	import Patzer from './Patzer.svelte';

	const PAUSE = 10_000;
	const FRIST = 5_000;

	const verlassen = new AbortController();

	let vergeblich = $state(false);

	onMount(() => {
		const takt = setInterval(versuchen, PAUSE);
		return () => {
			clearInterval(takt);
			verlassen.abort();
		};
	});

	async function versuchen() {
		const antwortet = await serverAntwortet();
		if (antwortet) await neuLaden();
		return antwortet;
	}

	async function jetztVersuchen() {
		vergeblich = false;
		vergeblich = !(await versuchen());
	}

	async function serverAntwortet() {
		try {
			const antwort = await fetch('/healthz', {
				cache: 'no-store',
				signal: AbortSignal.any([verlassen.signal, AbortSignal.timeout(FRIST)])
			});
			return antwort.status === 200;
		} catch {
			return false;
		}
	}
</script>

<Patzer
	art="stecker"
	titel="Der Server antwortet nicht"
	text="Die App versucht es gleich noch einmal."
>
	<Knopf onclick={jetztVersuchen}>Jetzt versuchen</Knopf>
	<p role="status">{vergeblich ? 'Noch keine Antwort.' : ''}</p>
</Patzer>

<style>
	p {
		min-height: 1.3em;
		margin-top: 1.25rem;
	}
</style>
