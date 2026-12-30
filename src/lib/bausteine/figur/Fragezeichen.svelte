<script lang="ts">
	let { x, y }: { x: number; y: number } = $props();
</script>

<g transform="translate({x} {y})">
	<g class="frage">
		<path
			d="M-9 -14C-9 -28 11 -28 11 -14C11 -5 1 -5 1 5"
			fill="none"
			stroke="var(--glieder)"
			stroke-width="7"
			stroke-linecap="round"
		/>
		<circle cx="1" cy="18" r="4.5" fill="var(--glieder)" />
	</g>
</g>
