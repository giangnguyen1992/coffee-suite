<script lang="ts">
	import { istGleichnamig } from '#lib/gleichnamig.ts';
	import type { Gefundene } from '#lib/server/bohnenkatalog/index.ts';
	import Bohnenbild from './Bohnenbild.svelte';
	import Knopf from './Knopf.svelte';
	import Schliessen from './Schliessen.svelte';

	type Props = {
		bohnen: Gefundene[];
		gesperrt: boolean;
		aufmachen: (bohne: Gefundene) => void;
		onclose: () => void;
	};

	let { bohnen, gesperrt, aufmachen, onclose }: Props = $props();

	let dialog: HTMLDialogElement;
	let ueberschrift: HTMLHeadingElement;

	const tueten = $derived([
		...bohnen.map((bohne) => ({ bohne, packungId: bohne.offenePackungId, istOffen: true })),
		...bohnen.map((bohne) => ({ bohne, packungId: bohne.naechstePackungId, istOffen: false }))
	]);

	$effect(fokusHalten);

	function fokusHalten() {
		void bohnen;
		if (document.activeElement === document.body) fokusRetten();
	}

	export function fokusRetten() {
		ueberschrift.focus();
	}
</script>

<dialog
	aria-labelledby="packungswahl-titel"
	{onclose}
	{@attach (element: HTMLDialogElement) => {
		dialog = element;
		dialog.showModal();
	}}
>
	<header>
		<h1
			id="packungswahl-titel"
			tabindex="-1"
			{@attach (element: HTMLHeadingElement) => {
				ueberschrift = element;
			}}
		>
			Welche Tüte ist offen?
		</h1>
		<Schliessen onclick={() => dialog.close()} />
	</header>
	{#if bohnen.length > 0}
		<ul>
			{#each tueten as { bohne, packungId, istOffen } (`${bohne.id}-${istOffen}`)}
				{#if packungId !== null}
					<li>
						<button
							type="button"
							aria-pressed={istOffen}
							aria-disabled={gesperrt}
							onclick={() => {
								if (istOffen) dialog.close();
								else aufmachen(bohne);
							}}
						>
							<Bohnenbild {bohne} />
							<b>{bohne.name}</b>
							{#if bohne.roesterei && istGleichnamig(bohne, bohnen)}
								<span>{bohne.roesterei}</span>
							{/if}
							{#if istOffen}<span>offen</span>{/if}
						</button>
					</li>
				{/if}
			{/each}
		</ul>
	{:else}
		<p>Im Schrank liegt keine Packung.</p>
		<div class="weiter"><Knopf href="/bohnen">Bohnen</Knopf></div>
	{/if}
</dialog>

<style>
	dialog {
		--luft: clamp(1.25rem, 0.75rem + 2vw, 2.5rem);
		width: min(60rem, 100vw - 1.5rem);
		max-width: none;
		max-height: 96dvh;
		padding: 0 var(--luft) var(--luft);
		border: 0;
		border-radius: clamp(1.875rem, 1.5rem + 1.5vw, 3.125rem);
		background: var(--tafel);
		color: var(--auf-tafel);
		text-align: center;
	}

	dialog:modal {
		overscroll-behavior: contain;
	}

	dialog::backdrop {
		overflow: hidden;
		overscroll-behavior: contain;
		background: color-mix(in oklab, var(--tief), transparent 40%);
	}

	dialog :global(:focus-visible) {
		outline-color: var(--auf-tafel);
	}

	header {
		position: sticky;
		top: 0;
		z-index: 1;
		display: flex;
		gap: 1rem;
		padding: var(--luft) 0 1rem;
		background: inherit;
		text-align: left;
	}

	h1 {
		font-size: clamp(1.625rem, 1.2rem + 1.7vw, 2.875rem);
	}

	ul {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1.25rem 1rem;
		margin: 0;
		padding: 0.5rem 0 0;
		list-style: none;
	}

	li {
		width: calc((100% - 1rem) / 2);
		min-width: 0;
	}

	button {
		--bildecken: 1.5rem;
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 0.25rem;
		width: 100%;
		padding: 0;
		border: 0;
		border-radius: 1.5rem;
		background: none;
		color: inherit;
		font: 600 clamp(1rem, 0.9rem + 0.5vw, 1.375rem) / 1.2 var(--text);
		overflow-wrap: anywhere;
		hyphens: auto;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		& b {
			margin-top: 0.625rem;
			font: 700 1.25em / 1.1 var(--kopf);
		}
	}

	[aria-pressed='true'] > :global(.bild) {
		box-shadow: 0 0 0 0.4375rem var(--haupt);
	}

	[aria-disabled='true'] {
		opacity: 0.5;
		cursor: default;
	}

	.weiter {
		margin: 1.5rem 0 0.5rem;
	}

	@media (width >= 700px) {
		ul {
			gap: 1.75rem 1.5rem;
		}

		li {
			width: 12rem;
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
