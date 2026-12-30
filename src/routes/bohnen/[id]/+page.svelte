<script lang="ts">
	import Kartenseite from '#lib/bausteine/Kartenseite.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.bean.id}
	<Kartenseite geladen={data} />
{/key}
