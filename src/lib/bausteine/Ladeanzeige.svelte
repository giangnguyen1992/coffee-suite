<script lang="ts">
	import Bohnzo from './Bohnzo.svelte';

	let anzeige: HTMLElement;

	export function istZuSehen(): boolean {
		return anzeige.checkVisibility({ visibilityProperty: true });
	}
</script>

<div
	class="laden"
	role="status"
	{@attach (element: HTMLElement) => {
		anzeige = element;
	}}
>
	<div class="mitte">
		<Bohnzo art="kaut" />
		<p>Einen Moment …</p>
		<div class="bohnen" aria-hidden="true"><i></i><i></i><i></i></div>
	</div>
</div>

<style>
	.laden {
		position: fixed;
		inset: 0;
		z-index: 50;
		display: grid;
		place-items: center;
		visibility: hidden;
		background: var(--grund);
		animation: abdecken 0s 0.5s forwards;
	}

	.mitte {
		display: grid;
		justify-items: center;
		gap: 2.125rem;
		width: clamp(15rem, 10.6rem + 18vw, 25rem);
		font: 700 clamp(1.375rem, 1.05rem + 1.35vw, 2.125rem) / 1 var(--kopf);
		animation: hereinkommen 0.34s 0.5s cubic-bezier(0.3, 1.6, 0.5, 1) backwards;
	}

	.bohnen {
		--blass: 0.22;
		display: none;
		gap: 1rem;

		& i {
			width: 1.5rem;
			height: 2rem;
			border-radius: 50%;
			transform: rotate(25deg);
			background: var(--kaffee);
			opacity: var(--blass);
			animation: angehen 1.8s infinite;
		}
		& i:nth-child(2) {
			animation-delay: 0.6s;
		}
		& i:nth-child(3) {
			animation-delay: 1.2s;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.mitte {
			animation: einblenden 0.15s 0.5s linear backwards;
		}

		.bohnen {
			display: flex;
		}
	}

	@media (prefers-color-scheme: dark) {
		.bohnen {
			--blass: 0.4;
		}
	}

	@keyframes abdecken {
		to {
			visibility: visible;
		}
	}

	@keyframes hereinkommen {
		from {
			transform: scale(0.4);
			opacity: 0;
		}
		30% {
			opacity: 1;
		}
	}

	@keyframes einblenden {
		from {
			opacity: 0;
		}
	}

	@keyframes angehen {
		0%,
		40% {
			opacity: 1;
		}
		60%,
		100% {
			opacity: var(--blass);
		}
	}
</style>
