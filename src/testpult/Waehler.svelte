<script lang="ts" generics="Wert extends string | number | boolean">
	type Props = {
		name: string;
		optionen: readonly { wert: Wert; name: string }[];
		wert: Wert;
	};

	let { name, optionen, wert = $bindable() }: Props = $props();
</script>

<div class="waehler" role="group" aria-label={name}>
	{#each optionen as option (option.wert)}
		<button type="button" aria-pressed={option.wert === wert} onclick={() => (wert = option.wert)}>
			{option.name}
		</button>
	{/each}
</div>

<style>
	.waehler {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
	}

	button {
		min-height: 3rem;
		padding: 0 1.25rem;
		border: 0.1875rem solid currentColor;
		border-radius: 3rem;
		background: none;
		color: inherit;
		font: 700 1.125rem var(--text);
		cursor: pointer;
	}

	[aria-pressed='true'] {
		background: var(--haupt);
		color: var(--auf-haupt);
	}
</style>
