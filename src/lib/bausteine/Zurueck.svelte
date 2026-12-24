<script lang="ts">
	import type { Snippet } from 'svelte';

	let { href, children }: { href: string; children: Snippet } = $props();
</script>

<a {href}>
	<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5L7.5 12l7 7" /></svg>
	{@render children()}
</a>

<style>
	a {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 3rem;
		padding-right: 0.75rem;
		color: inherit;
		font-weight: 800;
		text-decoration: none;

		& svg {
			width: 1.25em;
			fill: none;
			stroke: currentColor;
			stroke-width: 2.6;
			stroke-linecap: round;
			stroke-linejoin: round;
		}
	}
</style>
