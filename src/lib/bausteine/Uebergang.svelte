<script lang="ts">
	import { afterNavigate, onNavigate } from '$app/navigation';
	import { uebergang } from '#lib/uebergang.svelte.ts';

	type Props = { seite: HTMLElement | undefined; istVerdeckt: () => boolean };

	let { seite, istVerdeckt }: Props = $props();

	let flaeche: HTMLElement;

	onNavigate((navigation) => {
		if (seite) return uebergang.vorbereiten(navigation, { seite, flaeche, istVerdeckt });
	});
	afterNavigate(({ to }) => uebergang.angekommen(to?.route.id));
</script>

<div
	class="flaeche"
	inert
	aria-hidden="true"
	{@attach (element: HTMLElement) => {
		flaeche = element;
	}}
></div>

<style>
	.flaeche {
		position: fixed;
		inset: 0;
		z-index: 40;
		overflow: clip;
		pointer-events: none;

		& :global(.abbild) {
			position: absolute;
			top: 0;
			left: 0;
			height: 100dvh;
			overflow: clip;
		}

		& :global(.blatt) {
			height: 100%;
			overflow: clip;
			background: var(--grund);
			box-shadow: 0 0 0 0.375rem color-mix(in oklab, var(--tinte), transparent 80%);
			will-change: transform;
		}

		& :global(.rolle) {
			height: 100%;
			overflow: hidden;
		}

		& :global(:is(.rolle *, .rolle ::before, .rolle ::after)) {
			animation: none !important;
			transition: none !important;
		}
	}
</style>
