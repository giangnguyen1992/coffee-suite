<script module lang="ts">
	const REITER = [
		{ href: '/bohnen', name: 'Regal' },
		{ href: '/bohnen/weltkarte', name: 'Weltkarte' },
		{ href: '/bohnen/album', name: 'Album' }
	];
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import Reiter from './Reiter.svelte';
	import Zurueck from './Zurueck.svelte';

	let { rechts }: { rechts?: Snippet } = $props();

	let ueberschrift: HTMLHeadingElement;

	export function fokussieren(): void {
		ueberschrift.focus();
	}
</script>

<header>
	<Zurueck href="/">Start</Zurueck>
	<h1
		tabindex="-1"
		{@attach (element: HTMLHeadingElement) => {
			ueberschrift = element;
		}}
	>
		Bohnen
	</h1>
	<div class="reiter"><Reiter name="Ansicht" ziele={REITER} /></div>
	{#if rechts}<div class="rechts">{@render rechts()}</div>{/if}
</header>

<style>
	header {
		display: flex;
		flex: 1 0 100%;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem clamp(0.5rem, -0.4rem + 3.3vw, 2rem);
	}

	h1:focus {
		outline: none;
	}

	.reiter,
	.rechts {
		margin-left: auto;
	}

	@media (width < 700px) {
		h1 {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}
	}

	@media (width >= 700px) {
		.reiter {
			margin-left: 0;
		}
	}
</style>
