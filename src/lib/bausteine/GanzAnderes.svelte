<script lang="ts">
	import { chatsatz } from '#lib/mutigsaetze.ts';
	import type { Getraenk } from '#lib/server/rezeptbuch/index.ts';
	import { textKopieren } from '#lib/zwischenablage.ts';
	import Knopf from './Knopf.svelte';

	type Props = { getraenk: Getraenk; bohne: string; person: string };
	type Kopie = { satz: string; status: 'laeuft' | 'kopiert' | 'gescheitert' };

	let { getraenk, bohne, person }: Props = $props();

	let istOffen = $state(false);
	let kopie = $state.raw<Kopie>();

	const satz = $derived(chatsatz({ getraenk, bohne, person }));
	const meldung = $derived.by(() => {
		if (kopie?.satz !== satz || kopie.status === 'laeuft') return;
		return kopie.status === 'kopiert' ? 'Kopiert' : 'Markier den Satz und kopier ihn.';
	});

	function umschalten() {
		istOffen = !istOffen;
		kopie = undefined;
	}

	async function kopieren() {
		const begonnene: Kopie = { satz, status: 'laeuft' };
		kopie = begonnene;
		const status = (await textKopieren(begonnene.satz)) ? 'kopiert' : 'gescheitert';
		if (kopie === begonnene) kopie = { ...begonnene, status };
	}
</script>

<div>
	<Knopf klein leise aufgeklappt={istOffen} onclick={umschalten}>Etwas ganz anderes?</Knopf>
	{#if istOffen}
		<p class="satz">{satz}</p>
		<Knopf klein sanft onclick={() => void kopieren()}>Satz kopieren</Knopf>
	{/if}
	<p role="status">{meldung}</p>
</div>

<style>
	.satz {
		max-width: 34rem;
		margin-block: 0.75rem;
		padding: 0.75rem 1.25rem;
		border-radius: 1.5rem;
		background: color-mix(in oklab, currentColor, transparent 89%);
		overflow-wrap: anywhere;
		text-wrap: balance;
		user-select: text;
	}

	[role='status']:not(:empty) {
		margin-top: 0.75rem;
	}
</style>
