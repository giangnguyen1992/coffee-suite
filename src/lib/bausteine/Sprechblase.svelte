<script lang="ts">
	import { relativerTag, uhrzeit } from '#lib/datum.ts';
	import { GETRAENKE } from '#lib/getraenke.ts';
	import type { Nachzutragende } from '#lib/server/theke/index.ts';

	type Props = {
		nachzutragende: Nachzutragende;
		jetzt: Date;
		spalte?: number;
		onclick: () => void;
	};

	let { nachzutragende, jetzt, spalte, onclick }: Props = $props();

	const tag = $derived(relativerTag(nachzutragende.angetipptAm, jetzt));
	const getraenk = $derived(GETRAENKE[nachzutragende.getraenk]);
</script>

<button
	class={{ neben: spalte === undefined }}
	type="button"
	style:grid-column={spalte && `${spalte} / ${spalte + 1}`}
	{onclick}
>
	<b>Kaffee von {uhrzeit(nachzutragende.angetipptAm)}?</b>
	<span>{tag === 'heute' ? getraenk : `${tag}, ${getraenk}`}</span>
</button>

<style>
	button {
		position: absolute;
		inset: calc(100% + 0.25rem) 0 auto;
		width: fit-content;
		margin-inline: auto;
		display: grid;
		gap: 0.125rem;
		max-width: calc(100% - 0.5rem);
		min-height: 3rem;
		padding: 0.375rem 0.75rem 0.5rem;
		border: 0;
		border-radius: 1.25rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		font: 600 clamp(0.9375rem, 0.75rem + 0.77vw, 1.375rem) / 1.1 var(--text);
		text-align: left;
		text-wrap: balance;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	button::before {
		content: '';
		position: absolute;
		bottom: 100%;
		left: 50%;
		width: 1.75rem;
		height: 0.75rem;
		background: inherit;
		clip-path: polygon(50% 0, 100% 101%, 0 101%);
		translate: -50% 0.0625rem;
	}

	.neben {
		inset: auto 0 calc(var(--schild) + var(--hoehe) * 0.7) auto;
	}

	.neben::before {
		top: 100%;
		bottom: auto;
		left: 2rem;
		rotate: 180deg;
		translate: -50% -0.0625rem;
	}

	@media (width >= 700px) {
		button {
			padding: 0.75rem 1.25rem 0.875rem;
			border-radius: 1.75rem;
		}

		.neben {
			right: auto;
			left: calc(50% + var(--hoehe) * 0.3);
		}
	}

	b {
		font: 700 1.2em / 1.1 var(--kopf);
	}

	span::first-letter {
		text-transform: uppercase;
	}
</style>
