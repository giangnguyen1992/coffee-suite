<script lang="ts">
	import { prefersReducedMotion } from 'svelte/motion';
	import { laufenderShotHolen, type Bildschirm } from '#lib/shot/laufenderShot.svelte.ts';
	import { mengenhinweis, type Mengenhinweis } from '#lib/shot/mengenhinweis.ts';
	import Knopf from './Knopf.svelte';

	type Props = { bildschirm: Extract<Bildschirm, { werte: unknown }>; tafel?: HTMLElement };

	let { bildschirm, tafel = $bindable() }: Props = $props();

	const REGLER = [
		{ wert: 'ertrag', einheit: 'g', wort: 'Gramm' },
		{ wert: 'laufzeit', einheit: 's', wort: 'Sekunden' }
	] as const;
	const HINWEISE: Record<Mengenhinweis, string> = {
		'waage-auf-null': 'Die Waage sprang mitten im Shot auf 0. Schau, ob die Menge stimmt.',
		'tasse-mitgewogen': 'Die Tasse kam wohl erst mit dem Kaffee. Schau, ob die Menge stimmt.'
	};
	const BOHNEN = Array.from({ length: 10 }, (_, stelle) => 10 - stelle);

	const zahl = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
	const shot = laufenderShotHolen();

	const frist = $derived(bildschirm.status === 'fertig' ? bildschirm.schliesstUm : undefined);
	const hinweis = $derived(mengenhinweis(shot.punkte, bildschirm.stand.beginn));
</script>

<button
	class="daneben"
	type="button"
	tabindex="-1"
	aria-label="Tafel schließen"
	onclick={shot.tafelSchliessen}
></button>
<div
	class="tafel"
	{@attach (element: HTMLElement) => {
		tafel = element;
	}}
>
	<h1 id="shot-titel" tabindex="-1">Geschafft!</h1>
	{#if bildschirm.status === 'gescheitert'}
		<p role="alert">Keine Antwort. Ich weiß nicht, ob der Shot gespeichert ist.</p>
		<div class="antworten">
			<Knopf onclick={shot.speichern}>Nochmal</Knopf>
			<Knopf leise onclick={shot.ohneSpeichernWeiter}>Trotzdem weiter</Knopf>
		</div>
	{:else if bildschirm.status === 'aufGeraet'}
		<p role="alert">Gespeichert auf diesem Gerät, wird nachgereicht</p>
		<div class="antworten"><Knopf onclick={shot.tafelSchliessen}>Alles klar</Knopf></div>
	{:else}
		<p class="hinweis" role="status">{hinweis && HINWEISE[hinweis]}</p>
		<div class="regler">
			{#each REGLER as { wert, einheit, wort } (wert)}
				<div>
					<button type="button" onclick={() => shot.aendern(wert, -1)}>
						<span class="bild" aria-hidden="true">−</span>
						<span class="versteckt">Weniger {wort}</span>
					</button>
					<p aria-live="polite">
						<b>{zahl.format(bildschirm.werte[wert])}</b><small>&nbsp;{einheit}</small>
					</p>
					<button type="button" onclick={() => shot.aendern(wert, 1)}>
						<span class="bild" aria-hidden="true">+</span>
						<span class="versteckt">Mehr {wort}</span>
					</button>
				</div>
			{/each}
		</div>
		<div class="unten">
			<div class="uhr">
				{#key frist}
					{#if prefersReducedMotion.current}
						<span class={['bohnen', { abgelaufen: !frist }]} aria-hidden="true">
							{#each BOHNEN as sekunde (sekunde)}<i style:--sekunde={sekunde}></i>{/each}
						</span>
					{:else}
						<i class={['balken', { abgelaufen: !frist }]} aria-hidden="true"></i>
					{/if}
				{/key}
				<p>Speichert von selbst</p>
			</div>
			<Knopf sanft klein gesperrt={bildschirm.status !== 'fertig'} onclick={shot.alsVerunglueckt}>
				Verunglückt
			</Knopf>
		</div>
	{/if}
</div>

<style>
	.daneben {
		position: absolute;
		inset: 0;
		padding: 0;
		border: 0;
		background: none;
		cursor: default;
		-webkit-tap-highlight-color: transparent;
	}

	.tafel {
		position: absolute;
		bottom: clamp(1.25rem, 5dvh, 2.5rem);
		left: 50%;
		isolation: isolate;
		width: min(57.5rem, 100% - 1.5rem);
		max-height: calc(100% - 2.5rem);
		padding: clamp(1.25rem, 0.9rem + 1.3vw, 2.125rem) clamp(1rem, 0.6rem + 1.7vw, 2.5rem)
			clamp(1.5rem, 1rem + 1.6vw, 2.5rem);
		color: var(--auf-tafel);
		text-align: center;
		translate: -50% 0;

		&::before {
			content: '';
			position: absolute;
			inset: 0;
			z-index: -1;
			border-radius: clamp(1.875rem, 1.5rem + 1.5vw, 3.125rem);
			background: var(--tafel);
			box-shadow: 0 0.75rem color-mix(in srgb, var(--tief), transparent 80%);
		}
	}

	h1 {
		font-size: clamp(2.375rem, 1.9rem + 2vw, 3.75rem);
	}

	h1,
	.hinweis,
	.regler p,
	.uhr {
		pointer-events: none;
	}

	[role='alert'] {
		margin-top: 1.25rem;
	}

	.hinweis:not(:empty) {
		margin-top: 0.75rem;
		font-size: clamp(1.0625rem, 0.9rem + 0.8vw, 1.625rem);
		text-wrap: balance;
	}

	.regler {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.75rem clamp(1.5rem, 4vw, 3.125rem);
		margin: 1.25rem 0 1.5rem;

		& > div {
			display: flex;
			align-items: center;
			gap: 0.75rem;
		}

		& p {
			min-width: 2.9em;
			font-size: clamp(3.25rem, 2.5rem + 3.2vw, 5rem);
			font-weight: 800;
			line-height: 1;
			letter-spacing: -0.03em;
			white-space: nowrap;
		}

		& small {
			font-size: 0.45em;
		}

		& button {
			padding: 0;
			border: 0;
			border-radius: 50%;
			background: none;
			color: var(--tinte);
			cursor: pointer;
			touch-action: manipulation;
			-webkit-tap-highlight-color: transparent;
		}

		& button:focus-visible {
			outline-color: var(--auf-tafel);
		}

		& button:active .bild {
			background: var(--haupt);
			color: var(--auf-haupt);
		}
	}

	.bild {
		display: grid;
		place-items: center;
		width: clamp(3.5rem, 3rem + 1.8vw, 4.375rem);
		aspect-ratio: 1;
		border-radius: 50%;
		background: var(--neben);
		font: 800 2.75rem / 1 var(--text);
		pointer-events: none;
	}

	.unten {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: clamp(1rem, 4vw, 3.125rem);
	}

	.uhr {
		display: grid;
		min-width: 0;
		gap: 0.5rem;
		font-size: clamp(1.0625rem, 0.9rem + 0.8vw, 1.625rem);
		text-wrap: balance;
	}

	.balken {
		height: 0.875rem;
		border-radius: 0.625rem;
		background: var(--kaffee);
		transform-origin: 0 50%;
		animation: leeren 10s linear forwards;
	}

	.abgelaufen.balken {
		animation: none;
		transform: scaleX(0);
	}

	.bohnen {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: clamp(0.25rem, 6.4vw - 1.25rem, 0.5625rem);
		min-width: 0;

		& i {
			width: 1.1875rem;
			aspect-ratio: 19 / 25;
			border-radius: 50%;
			background: var(--kaffee);
			rotate: 25deg;
			animation: verblassen 0.15s calc(var(--sekunde) * 1s - 0.15s) linear forwards;
		}
	}

	.abgelaufen.bohnen i {
		animation: none;
		opacity: 0.16;
	}

	.antworten {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 1.25rem 1rem;
		margin: 1.5rem 0 0.5rem;
	}

	@media (width < 380px) and (prefers-reduced-motion: reduce) {
		.uhr {
			font-size: 1rem;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.tafel::before,
		h1,
		.hinweis,
		.regler p,
		.bild,
		.unten {
			animation: hochkommen 0.42s cubic-bezier(0.2, 0.9, 0.3, 1.12) backwards;
		}
	}

	@keyframes hochkommen {
		from {
			transform: translateY(15rem);
			opacity: 0;
		}
	}

	@keyframes leeren {
		to {
			transform: scaleX(0);
		}
	}

	@keyframes verblassen {
		to {
			opacity: 0.16;
		}
	}
</style>
