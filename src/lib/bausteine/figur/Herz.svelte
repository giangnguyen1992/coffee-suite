<script lang="ts">
	import { HERZ } from './formen';

	type Props = { x: number; y: number; nr: number; groesse?: number };

	let { x, y, nr, groesse = 1 }: Props = $props();
</script>

<g transform="translate({x} {y}) scale({groesse})">
	<path class="herz" style:--nr={nr} d={HERZ} />
</g>
