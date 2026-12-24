<script lang="ts">
	import type { Snippet } from 'svelte';
	import Bohnzo from './Bohnzo.svelte';

	type Props = { art: 'loeffel' | 'stecker'; titel: string; text: string; children: Snippet };

	let { art, titel, text, children }: Props = $props();
</script>

<svelte:head>
	<title>{titel} · Bohnzo</title>
</svelte:head>

<div class="patzer">
	<div class="figur"><Bohnzo {art} /></div>
	<div class="ansage">
		<h1>{titel}</h1>
		<p>{text}</p>
		<div class="weiter">{@render children()}</div>
	</div>
</div>

<style>
	.patzer {
		display: grid;
		align-content: center;
		justify-items: center;
		gap: 3.5rem;
		padding: 2rem var(--rand);
		text-align: center;
	}

	.figur {
		width: 16rem;
	}

	.ansage p {
		margin-top: 0.5rem;
	}

	.weiter {
		margin-top: clamp(1rem, 0.6rem + 1.6vw, 1.875rem);
	}

	@media (width >= 700px) {
		.patzer {
			grid-template-columns: 1fr 1.15fr;
			align-items: center;
			gap: 4.5vw;
			justify-items: start;
			text-align: left;
		}

		.figur {
			justify-self: end;
			width: min(100%, 28.75rem);
		}
	}
</style>
