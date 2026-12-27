<script lang="ts">
	import { page } from '$app/state';

	type Props = { name: string; ziele: { href: string; name: string }[]; suche?: string };

	let { name: bezeichnung, ziele, suche = '' }: Props = $props();

	const gewaehlter = $derived(ziele.findIndex(({ href }) => href === page.url.pathname));
</script>

<nav aria-label={bezeichnung}>
	{#each ziele as { href, name }, stelle (href)}
		<a
			href="{href}{suche}"
			aria-current={stelle === gewaehlter ? 'page' : undefined}
			data-richtung={stelle < gewaehlter ? 'zurueck' : undefined}
		>
			{name}
		</a>
	{/each}
</nav>

<style>
	nav {
		display: flex;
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

	@media (width >= 700px) {
		nav {
			padding: 0.375rem;
		}

		a {
			min-height: 3.5rem;
			padding: 0 1.5rem;
		}
	}
</style>
