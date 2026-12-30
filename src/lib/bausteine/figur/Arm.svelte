<script lang="ts">
	type Props = { seite: 'links' | 'rechts'; x: number; y: number; ober?: number; unter?: number };

	let { seite, x, y, ober = 26, unter = 24 }: Props = $props();
</script>

<g transform="translate({x} {y}){seite === 'rechts' ? ' scale(-1 1)' : ''}">
	<g class={['arm', seite]}>
		<path class="glied" d="M0 0V{ober}" />
		<g transform="translate(0 {ober})">
			<g class="unterarm">
				<g class="spiel">
					<path class="glied" d="M0 0V{unter}" />
					<g transform="translate(0 {unter + 6})">
						<g class="hand">
							<g class="finger">
								<circle cx="-7.5" cy="6.5" r="4.4" /><circle cx="0" cy="10.5" r="4.4" /><circle
									cx="7.5"
									cy="6.5"
									r="4.4"
								/>
							</g>
							<ellipse class="daumen" cx="9" cy="-3" rx="4.8" ry="3.6" />
							<circle r="9.5" />
						</g>
					</g>
				</g>
			</g>
		</g>
	</g>
</g>
