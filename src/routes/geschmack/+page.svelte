<script lang="ts">
	import Geschmack from '#lib/bausteine/Geschmack.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.seite.person.kuerzel}
	<Geschmack geladen={data.seite} />
{/key}
