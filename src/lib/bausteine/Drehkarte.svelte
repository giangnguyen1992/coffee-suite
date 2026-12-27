<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = { halbeDrehungen: number; children: Snippet };

	let { halbeDrehungen, children }: Props = $props();

	let dreh: HTMLElement;

	const zeigtHinten = $derived(halbeDrehungen % 2 !== 0);

	export function drehtSich(): boolean {
		return [dreh, ...dreh.children].some((teil) => teil.getAnimations().length > 0);
	}
</script>

<div
	class={['dreh', { 'zeigt-hinten': zeigtHinten }]}
	style:--drehung={halbeDrehungen !== 0 ? `rotateY(${halbeDrehungen * 180}deg)` : undefined}
	{@attach (element: HTMLElement) => {
		dreh = element;
	}}
>
	{@render children()}
</div>

<style>
	.dreh {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		height: 100%;

		& > :global(*) {
			grid-area: 1 / 1;
			border-radius: 1.875rem;
			box-shadow: 0 0.5rem 0 #0000002b;
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.dreh {
			transform: var(--drehung, none);
			transform-style: preserve-3d;
			transition: transform 0.6s cubic-bezier(0.5, -0.2, 0.3, 1.3);

			& > :global(*) {
				backface-visibility: hidden;
			}

			& > :global(.hinten) {
				transform: rotateY(180deg);
			}
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.dreh > :global(*) {
			transition: opacity 0.25s;
		}

		.dreh > :global(.hinten),
		.zeigt-hinten > :global(.vorn) {
			opacity: 0;
		}

		.zeigt-hinten > :global(.hinten) {
			opacity: 1;
		}
	}
</style>
