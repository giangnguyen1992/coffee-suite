<script lang="ts">
	import type { Packungsweg } from '#lib/packungsweg.svelte.ts';
	import type { Gefundene } from '#lib/server/bohnenkatalog/index.ts';
	import type { Zeugnisverweise } from '#lib/zeugnisverweise.svelte.ts';
	import Knopf from './Knopf.svelte';

	type Props = { bohne: Gefundene; weg: Packungsweg; zeugnisse: Zeugnisverweise };

	let { bohne, weg, zeugnisse }: Props = $props();

	const zeugnis = $derived(zeugnisse.von(bohne.id));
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
{#if zeugnis}
	<a href="/zeugnis/{zeugnis.packungId}">
		{zeugnis.istVollstaendig ? 'Zeugnis' : 'Zeugnis geben'}
	</a>
{/if}

<style>
	a {
		align-content: center;
		min-height: 3rem;
		padding-inline: 0.5rem;
		color: inherit;
		font-weight: 700;
		text-underline-offset: 0.2em;
	}
</style>
