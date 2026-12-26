<script lang="ts">
	import Shotdetails from '#lib/bausteine/Shotdetails.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.details.id}
	<Shotdetails geladen={data.details} personen={data.personen} bohneId={data.bohne?.id} />
{/key}
