<script lang="ts">
	const BOHNEN = Array.from({ length: 13 }, (_, i) => {
		const winkel = -Math.PI * (0.06 + (0.88 * i) / 12);
		const weite = 7 + ((i * 5) % 7) * 0.625;
		return { x: Math.cos(winkel) * weite, y: Math.sin(winkel) * weite, drehung: i * 80 };
	});
</script>

{#each BOHNEN as { x, y, drehung } (drehung)}
	<i style:--x="{x}rem" style:--y="{y}rem" style:--drehung="{drehung}deg"></i>
{/each}

<style>
	i {
		position: absolute;
		width: 0.9375rem;
		height: 1.3125rem;
		margin: -0.625rem;
		border-radius: 50%;
		background: var(--milch);
		opacity: 0;

		&:nth-child(3n) {
			background: #a34a24;
		}

		&:nth-child(3n + 1) {
			background: var(--haupt);
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		i {
			animation: spritzen 0.62s var(--aufschlag, 0.95s) ease-out;
		}
	}

	@keyframes spritzen {
		0% {
			transform: scale(0.3);
			opacity: 1;
		}
		55% {
			transform: translate(var(--x), var(--y)) rotate(var(--drehung));
			opacity: 1;
		}
		100% {
			transform: translate(calc(var(--x) * 1.25), calc(var(--y) + 5.6rem))
				rotate(calc(var(--drehung) * 1.75)) scale(0.6);
			opacity: 0;
		}
	}
</style>
