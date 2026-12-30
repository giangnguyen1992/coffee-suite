<script lang="ts">
	type Props = { seite: 'links' | 'rechts'; x: number; y?: number; lang?: number };

	let { seite, x, y = 186, lang = 35 }: Props = $props();
</script>

<g transform="translate({x} {y}){seite === 'rechts' ? ' scale(-1 1)' : ''}">
	<g class={['bein', seite]}>
		<path class="glied" d="M0 0V{lang}" />
		<g transform="translate(0 {lang}) scale(1.3)">
			<g class="schuh">
				<path d="M7 7V-3C7 -8 -1 -9 -5 -5C-12 -7 -23 -3 -23 7Z" fill="var(--akzent)" />
				<path d="M-23 7C-23 0 -18 -3 -13 -3C-12 2 -13 5 -13 7Z" fill="#fff6ea" />
				<path
					class="fein"
					d="M-9 -4l4 5M-4 -6l4 5"
					fill="none"
					stroke="#1c1340"
					stroke-width="2"
					stroke-linecap="round"
				/>
				<rect x="-25" y="5" width="34" height="6" rx="3" fill="#fff6ea" />
			</g>
		</g>
	</g>
</g>
