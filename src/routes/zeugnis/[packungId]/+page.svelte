<script lang="ts">
	import Zeugnis from '#lib/bausteine/Zeugnis.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key `${data.seite.stand.packungId} ${data.seite.angefragt}`}
	<Zeugnis geladen={data.seite} />
{/key}
