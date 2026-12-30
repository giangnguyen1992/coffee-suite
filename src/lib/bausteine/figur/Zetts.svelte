<script lang="ts">
	let { x, y }: { x: number; y: number } = $props();

	const ZETTS = [
		[0, 0, 1],
		[16, -18, 1.4],
		[36, -36, 1.8]
	] as const;
</script>

{#each ZETTS as [dx, dy, groesse], nr (nr)}
	<g transform="translate({x + dx} {y + dy}) scale({groesse})">
		<path class="zett" style:--nr={nr} d="M-5 -5H5L-5 5H5" />
	</g>
{/each}
