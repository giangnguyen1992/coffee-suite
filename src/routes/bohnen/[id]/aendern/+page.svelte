<script lang="ts">
	import Bohnenformular from '#lib/bausteine/Bohnenformular.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.bohne.id}
	<Bohnenformular vorhandene={data.bohne} />
{/key}
