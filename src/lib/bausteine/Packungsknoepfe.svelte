<script lang="ts">
	import type { Packungsweg } from '#lib/packungsweg.svelte.ts';
	import type { FoundBean } from '#lib/server/beanCatalog/index.ts';
	import Knopf from './Knopf.svelte';

	type Props = { bohne: FoundBean; weg: Packungsweg };

	let { bohne, weg }: Props = $props();
</script>

{#if bohne.state === 'open'}
	<Knopf klein leise gesperrt={weg.laeuft} onclick={() => weg.antippen('leer', bohne)}>
		Ist leer
	</Knopf>
{:else if bohne.state === 'unopened'}
	<Knopf klein sanft gesperrt={weg.laeuft} onclick={() => weg.antippen('aufmachen', bohne)}>
		Aufmachen
	</Knopf>
{/if}
<Knopf klein leise gesperrt={weg.laeuft} onclick={() => weg.antippen('nachgekauft', bohne)}>
	Nachgekauft
</Knopf>
