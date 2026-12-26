<script module lang="ts">
	const REITER = [
		{ href: '/rezepte', name: 'Meine Rezepte' },
		{ href: '/geschmack', name: 'Mein Geschmack' }
	];
	const BLEIBT_GEWAEHLT = ['getraenk', 'bohne'];
</script>

<script lang="ts">
	import { page } from '$app/state';
	import { personenadresse } from '#lib/getraenkweg.svelte.ts';
	import Reiter from './Reiter.svelte';
	import Zurueck from './Zurueck.svelte';

	let { kuerzel, bohneId }: { kuerzel: string; bohneId?: number } = $props();

	const suche = $derived.by(() => {
		const gewaehlt = [...page.url.searchParams].filter(([name]) => BLEIBT_GEWAEHLT.includes(name));
		return `?${new URLSearchParams([['person', kuerzel], ...gewaehlt])}`;
	});
</script>

<header>
	<Zurueck href={personenadresse(kuerzel, bohneId)}>Getränke</Zurueck>
	<Reiter name="Ansicht" ziele={REITER} {suche} />
</header>

<style>
	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.25rem 1rem;
	}
</style>
