<script lang="ts">
	import type { Snippet } from 'svelte';
	import Knopf from './Knopf.svelte';

	type Props = {
		titel: string;
		hinweis?: string;
		abbrechen: string;
		onclose: () => void;
		children: Snippet;
		antworten?: Snippet;
	};

	let { titel, hinweis, abbrechen, onclose, children, antworten }: Props = $props();

	const uid = $props.id();
	let dialog: HTMLDialogElement;
	let ueberschrift: HTMLHeadingElement;

	$effect(fokusHalten);

	function fokusHalten() {
		void antworten;
		if (!dialog.contains(document.activeElement)) ueberschrift.focus();
	}
</script>

<dialog
	aria-labelledby="{uid}-hinweis {uid}-titel"
	{onclose}
	{@attach (element: HTMLDialogElement) => {
		dialog = element;
		dialog.showModal();
	}}
>
	{#if hinweis}<p id="{uid}-hinweis" class="hinweis">{hinweis}</p>{/if}
	<h1
		id="{uid}-titel"
		tabindex="-1"
		{@attach (element: HTMLHeadingElement) => {
			ueberschrift = element;
		}}
	>
		{titel}
	</h1>
	{@render children()}
	<div class="antworten">
		{@render antworten?.()}
		<Knopf leise onclick={() => dialog.close()}>{abbrechen}</Knopf>
	</div>
</dialog>

<style>
	dialog {
		width: min(48rem, 100vw - 1.5rem);
		max-width: none;
		max-height: 96dvh;
		padding: clamp(1.25rem, 0.75rem + 2vw, 2.5rem);
		border: 0;
		border-radius: clamp(1.875rem, 1.5rem + 1.5vw, 3.125rem);
		background: var(--tafel);
		color: var(--auf-tafel);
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

	.hinweis {
		width: fit-content;
		margin-bottom: 1rem;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	h1 {
		margin-bottom: 1rem;
		font-size: clamp(1.625rem, 1.2rem + 1.7vw, 2.5rem);
		hyphens: auto;
		overflow-wrap: anywhere;
	}

	h1:focus {
		outline: none;
	}

	.antworten {
		display: flex;
		flex-wrap: wrap;
		gap: 1.25rem 1rem;
		margin: 1.5rem 0 0.5rem;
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
