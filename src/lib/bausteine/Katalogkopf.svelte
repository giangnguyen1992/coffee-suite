<script module lang="ts">
	const REITER = [
		{ href: '/bohnen', name: 'Regal' },
		{ href: '/bohnen/weltkarte', name: 'Weltkarte' },
		{ href: '/bohnen/album', name: 'Album' }
	];
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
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
	<nav aria-label="Ansicht">
		{#each REITER as { href, name } (href)}
			<a {href} aria-current={page.url.pathname === href ? 'page' : undefined}>{name}</a>
		{/each}
	</nav>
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

	nav {
		display: flex;
		margin-left: auto;
		padding: 0.25rem;
		border-radius: 3rem;
		background: color-mix(in oklab, var(--tinte), transparent 86%);
	}

	a {
		display: grid;
		place-items: center;
		min-height: 2.75rem;
		padding: 0 0.6875rem;
		border-radius: 3rem;
		color: inherit;
		font-weight: 800;
		text-decoration: none;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	[aria-current] {
		background: var(--tinte);
		color: var(--grund);
	}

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
		nav {
			margin-left: 0;
			padding: 0.375rem;
		}

		a {
			min-height: 3.5rem;
			padding: 0 1.5rem;
		}
	}
</style>
