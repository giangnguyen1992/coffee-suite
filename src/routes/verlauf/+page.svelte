<svelte:head>
	<title>Verlauf · Bohnzo</title>
</svelte:head>

<p>Tipp einen Shot an, dann siehst du seine Kurven.</p>

<style>
	p {
		padding: 2rem;
		border: 0.1875rem dashed color-mix(in oklab, var(--tinte), transparent 50%);
		border-radius: 2rem;
		text-align: center;
	}

	@media (width < 1000px) {
		p {
			display: none;
		}
	}
</style>
