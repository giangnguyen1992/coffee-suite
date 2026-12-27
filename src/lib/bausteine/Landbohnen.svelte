<script lang="ts">
	import { tick } from 'svelte';
	import type { Gefundene, Postkarte as Landpostkarte } from '#lib/server/bohnenkatalog/index.ts';
	import Bohnenkarte from './Bohnenkarte.svelte';
	import Knopf from './Knopf.svelte';
	import Postkarte, { type Auftritt } from './Postkarte.svelte';

	type Props = {
		name: string;
		bohnen: Gefundene[];
		postkarte: Landpostkarte | undefined;
		auftritt: Auftritt;
		onclose: () => void;
	};

	let { name, bohnen, postkarte, auftritt, onclose }: Props = $props();

	let dialog: HTMLDialogElement;
	let ueberschrift: HTMLHeadingElement;
	let umgedrehte = $state<number>();

	$effect(fokusHalten);

	function fokusHalten() {
		void bohnen;
		void tick().then(() => {
			if (dialog.isConnected && !dialog.contains(document.activeElement)) ueberschrift.focus();
		});
	}
</script>

<dialog
	class={{ 'mit-postkarte': postkarte }}
	aria-labelledby="landbohnen-titel"
	{onclose}
	{@attach (element: HTMLDialogElement) => {
		dialog = element;
		dialog.showModal();
	}}
>
	<header>
		<h1
			id="landbohnen-titel"
			tabindex="-1"
			{@attach (element: HTMLHeadingElement) => {
				ueberschrift = element;
			}}
		>
			{name}
		</h1>
		{#if bohnen.length > 1}<p>{bohnen.length} Bohnen</p>{/if}
		<div class="schliessen"><Knopf klein onclick={() => dialog.close()}>Schließen</Knopf></div>
	</header>
	{#if bohnen.length === 0}<p class="leer">Von hier war noch keine Tüte da.</p>{/if}
	<ul>
		{@render karten(bohnen.slice(0, 1))}
		{#if postkarte}<li><Postkarte {postkarte} {auftritt} /></li>{/if}
		{@render karten(bohnen.slice(1))}
	</ul>
</dialog>

{#snippet karten(gezeigte: Gefundene[])}
	{#each gezeigte as bohne (bohne.id)}
		<li>
			<Bohnenkarte
				{bohne}
				umgedreht={bohne.id === umgedrehte}
				onumdrehen={(umgedreht) => {
					umgedrehte = umgedreht ? bohne.id : undefined;
				}}
			>
				{#snippet knoepfe()}
					<Knopf klein leise href="/bohnen/{bohne.id}">Zur Karte</Knopf>
				{/snippet}
			</Bohnenkarte>
		</li>
	{/each}
{/snippet}

<style>
	dialog {
		--luft: clamp(1.25rem, 0.75rem + 2vw, 2.25rem);
		width: fit-content;
		max-width: min(60rem, 100vw - 1.5rem);
		max-height: 96dvh;
		padding: 0 var(--luft) var(--luft);
		border: 0;
		border-radius: clamp(1.875rem, 1.5rem + 1.5vw, 3.125rem);
		background: light-dark(var(--band), var(--grund));
		color: light-dark(var(--auf-band), var(--tinte));
	}

	dialog:modal {
		overscroll-behavior: contain;
	}

	dialog::backdrop {
		overflow: hidden;
		overscroll-behavior: contain;
		background: color-mix(in oklab, var(--tief), transparent 40%);
	}

	dialog :is(:global(.vorn), .schliessen :global(*)):focus-visible {
		outline-color: currentColor;
	}

	header {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 0.25rem 1rem;
		padding: var(--luft) 0 1.25rem;
		background: inherit;
	}

	h1 {
		min-width: 0;
		font-size: clamp(1.625rem, 1.2rem + 1.7vw, 2.5rem);
		hyphens: auto;
		overflow-wrap: anywhere;
	}

	h1:focus {
		outline: none;
	}

	.leer {
		margin-bottom: 1.25rem;
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li {
		width: min(16rem, 100%);
	}

	.schliessen {
		margin-left: auto;
	}

	@media (width < 700px) {
		.mit-postkarte {
			width: 100%;
		}

		li {
			width: 100%;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		dialog[open] {
			animation: dazukommen 0.2s ease-out;
		}
	}

	@keyframes dazukommen {
		from {
			transform: translateY(1.25rem) scale(0.96);
			opacity: 0;
		}
	}
</style>
