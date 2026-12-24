<script lang="ts">
	import Buehne from '#lib/bausteine/Buehne.svelte';
	import Schriftzug from '#lib/bausteine/Schriftzug.svelte';
</script>

<svelte:head>
	<title>Bohnzo</title>
</svelte:head>

<Buehne>
	{#snippet grund()}
		<h1><Schriftzug /></h1>
	{/snippet}
</Buehne>

<style>
	h1 {
		width: min(80%, 34rem, 65dvh);
	}
</style>
