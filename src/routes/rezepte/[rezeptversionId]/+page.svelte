<script lang="ts">
	import Versionsdetails from '#lib/bausteine/Versionsdetails.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.seite.angaben.id}
	<Versionsdetails geladen={data.seite} />
{/key}
