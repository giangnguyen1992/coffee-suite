<script lang="ts">
	import { STERN } from './formen';

	const STERNE = [
		[6, 44, '#ffd53d'],
		[216, 30, '#fff6ea'],
		[-16, 122, '#ff8fa6'],
		[236, 112, '#7ed3f2'],
		[64, -22, '#fff6ea'],
		[176, -26, '#ffd53d']
	] as const;
</script>

{#each STERNE as [x, y, farbe], nr (nr)}
	<g transform="translate({x} {y})">
		<path class="stern" style:--nr={nr} d={STERN} fill={farbe} />
	</g>
{/each}
