<script lang="ts">
	import type { Packungsweg } from '#lib/packungsweg.svelte.ts';
	import type { Gefundene } from '#lib/server/bohnenkatalog/index.ts';
	import Knopf from './Knopf.svelte';

	type Props = { bohne: Gefundene; weg: Packungsweg };

	let { bohne, weg }: Props = $props();
</script>

{#if bohne.zustand === 'offen'}
	<Knopf klein leise gesperrt={weg.laeuft} onclick={() => weg.antippen('leer', bohne)}>
		Ist leer
	</Knopf>
{:else if bohne.zustand === 'im-schrank'}
	<Knopf klein gesperrt={weg.laeuft} onclick={() => weg.antippen('aufmachen', bohne)}>
		Aufmachen
	</Knopf>
{/if}
<Knopf
	klein
	leise={bohne.zustand !== 'getrunken'}
	gesperrt={weg.laeuft}
	onclick={() => weg.antippen('nachgekauft', bohne)}
>
	Nachgekauft
</Knopf>
