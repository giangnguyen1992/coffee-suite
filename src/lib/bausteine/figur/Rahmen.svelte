<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = { schatten?: number; boden?: Snippet; beine: Snippet; children: Snippet };

	let { schatten = 62, boden, beine, children }: Props = $props();
</script>

<ellipse class="bodenschatten" cx="110" cy="236" rx={schatten} ry="7" />
{@render boden?.()}
<g class="sprung">
	<g class="feder">
		<g class="beine">{@render beine()}</g>
		<g class="oberteil"><g class="wipp">{@render children()}</g></g>
	</g>
</g>
