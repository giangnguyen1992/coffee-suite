<script lang="ts">
	import { FIGUREN, type Figur, type Stimmung } from '#lib/figuren.ts';
	import type { Person } from '#lib/server/rezeptbuch/index.ts';
	import FigurBild from './Figur.svelte';
	import Knopf from './Knopf.svelte';

	type Urteil = 'gewaehlt' | 'vergeben' | 'keine-antwort';
	type Wahl = { status: 'offen'; meldung?: string } | { status: 'laeuft'; figur: Figur };
	type Props = {
		person: Person;
		personen: Person[];
		waehlen: (figur: Figur) => Promise<Urteil>;
		ongewaehlt: () => void;
		onclose: () => void;
	};

	let { person, personen, waehlen, ongewaehlt, onclose }: Props = $props();

	let dialog: HTMLDialogElement;
	let ueberschrift: HTMLHeadingElement;
	let wahl = $state.raw<Wahl>({ status: 'offen' });

	const gelb = $derived(wahl.status === 'laeuft' ? wahl.figur : person.figur);
	const besitzer = $derived(new Map(personen.map((andere) => [andere.figur, andere])));

	$effect(gesperrtenFokusRetten);

	async function antippen(figur: Figur) {
		if (wahl.status === 'laeuft') return;
		if (figur === person.figur) return dialog.close();

		wahl = { status: 'laeuft', figur };
		const urteil = await waehlen(figur);
		if (!dialog.isConnected || !dialog.open) return;
		if (urteil === 'gewaehlt') {
			ongewaehlt();
			dialog.close();
			return;
		}
		wahl = { status: 'offen', meldung: meldungZu(urteil, figur) };
	}

	function meldungZu(urteil: Exclude<Urteil, 'gewaehlt'>, figur: Figur): string {
		const schneller = besitzer.get(figur);
		return urteil === 'vergeben' && schneller
			? `Die hat sich gerade ${schneller.name} geschnappt.`
			: 'Keine Antwort. Versuch es noch einmal.';
	}

	function stimmungVon(figur: Figur, vergeben: boolean): Stimmung {
		if (wahl.status === 'laeuft' && wahl.figur === figur) return 'sieg';
		return vergeben ? 'schlaeft' : 'wartet';
	}

	function gesperrtenFokusRetten() {
		void besitzer;
		if (dialog.querySelector(':disabled') === document.activeElement) ueberschrift.focus();
	}
</script>

<dialog
	aria-labelledby="auswahl-titel"
	{onclose}
	{@attach (element: HTMLDialogElement) => {
		dialog = element;
		dialog.showModal();
	}}
>
	<h1
		id="auswahl-titel"
		tabindex="-1"
		{@attach (element: HTMLHeadingElement) => {
			ueberschrift = element;
		}}
	>
		Such dir eine Figur aus, {person.name}
	</h1>
	<ul>
		{#each FIGUREN as { figur, name } (figur)}
			{const andere = $derived(figur === person.figur ? undefined : besitzer.get(figur))}
			<li>
				<button
					type="button"
					disabled={andere !== undefined}
					aria-pressed={figur === gelb}
					aria-label={andere && `${name}, gehört ${andere.name}`}
					onclick={() => antippen(figur)}
				>
					<FigurBild {figur} stimmung={stimmungVon(figur, andere !== undefined)} />
					{andere?.name ?? name}
				</button>
			</li>
		{/each}
	</ul>
	<div class="meldung" role="alert">
		{#if wahl.status === 'offen' && wahl.meldung}<p>{wahl.meldung}</p>{/if}
	</div>
	<div class="schliessen"><Knopf onclick={() => dialog.close()}>Schließen</Knopf></div>
</dialog>

<style>
	dialog {
		--glieder: var(--auf-tafel);
		width: min(60rem, 100vw - 1.5rem);
		max-width: none;
		max-height: 96dvh;
		padding: clamp(1.25rem, 0.75rem + 2vw, 2.5rem) clamp(0.75rem, 0.1rem + 2.6vw, 2.75rem);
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

	h1 {
		font-size: clamp(1.625rem, 1.2rem + 1.7vw, 2.875rem);
	}

	h1:focus {
		outline: none;
	}

	ul {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.375rem;
		margin: 1rem 0 0;
		padding: 0;
		list-style: none;
	}

	button {
		display: grid;
		justify-items: center;
		gap: 0.375rem;
		width: 100%;
		padding: 0.5rem 0.125rem 0.625rem;
		border: 0;
		border-radius: 1.125rem;
		background: color-mix(in oklab, var(--tafel), var(--auf-tafel) 11%);
		color: inherit;
		font: 600 clamp(0.9375rem, 0.75rem + 0.75vw, 1.375rem) / 1.1 var(--kopf);
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		& > :global(.figur) {
			height: clamp(4.5rem, 10.5dvh, 5.5rem);
		}
	}

	[aria-pressed='true'] {
		--glieder: var(--auf-haupt);
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	:disabled {
		opacity: 0.5;
		cursor: default;
	}

	:focus-visible {
		outline-color: var(--auf-tafel);
		outline-offset: -0.3125rem;
	}

	[aria-pressed='true']:focus-visible {
		outline-color: var(--auf-haupt);
	}

	.meldung {
		display: grid;
		align-content: center;
		min-height: 2.75rem;

		& p {
			justify-self: center;
			padding: 0.375rem 1rem;
			border-radius: 1rem;
			background: var(--haupt);
			color: var(--auf-haupt);
		}
	}

	.schliessen {
		--haupt: color-mix(in oklab, var(--auf-tafel), var(--tafel) 82%);
		--auf-haupt: var(--auf-tafel);
		margin-bottom: 0.5rem;
	}

	@media (width >= 700px) {
		.meldung {
			min-height: 4.25rem;
		}

		ul {
			grid-template-columns: repeat(5, minmax(0, 1fr));
			gap: 1rem;
			margin-top: 1.5rem;
		}

		button {
			padding: 0.75rem 0.5rem 0.875rem;
			border-radius: 1.875rem;

			& > :global(.figur) {
				height: clamp(4.5rem, 17dvh, 9.5rem);
			}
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
