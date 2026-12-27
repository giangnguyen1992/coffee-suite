<script lang="ts">
	type Props = { titel: string; text?: string; spalte?: number; schmal?: boolean } & (
		| { href: string }
		| { onclick: () => void }
	);

	let { titel, text, spalte, schmal = false, ...ziel }: Props = $props();

	const klasse = $derived(['blase', { neben: spalte === undefined, schmal }]);
	const platz = $derived(spalte && `${spalte} / ${spalte + 1}`);
</script>

{#if 'href' in ziel}
	<a class={klasse} style:grid-column={platz} href={ziel.href}>{@render inhalt()}</a>
{:else}
	<button class={klasse} type="button" style:grid-column={platz} onclick={ziel.onclick}>
		{@render inhalt()}
	</button>
{/if}

{#snippet inhalt()}
	<b>{titel}</b>
	{#if text}<span>{text}</span>{/if}
{/snippet}

<style>
	.blase {
		position: absolute;
		inset: calc(100% + 0.25rem) 0 auto;
		width: fit-content;
		margin-inline: auto;
		display: grid;
		grid-template-columns: minmax(0, auto);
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
		text-decoration: none;
		overflow-wrap: break-word;
		text-wrap: balance;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	.blase::before {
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

	@media (width < 700px) {
		.neben.schmal {
			max-width: 12.75rem;
		}
	}

	@media (width >= 700px) {
		.blase {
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

	.schmal b {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
	}

	span::first-letter {
		text-transform: uppercase;
	}
</style>
