<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		seite: 'links' | 'rechts';
		x: number;
		y: number;
		r: number;
		pupille: number;
		ring?: number;
		glanz?: number;
		drin?: Snippet;
		davor?: Snippet;
	};

	let { seite, x, y, r, pupille, ring = 5, glanz = 1, drin, davor }: Props = $props();

	const uid = $props.id();
	const lid = $derived(r * 1.6);
	const zu = $derived(2 * r + 5);
</script>

<g transform="translate({x} {y})">
	<g class={['auge', seite]} style:--r={r}>
		<clipPath id="{uid}-auge"><circle {r} /></clipPath>
		<circle class="augenrand" r={r + ring} />
		<g clip-path="url(#{uid}-auge)">
			<circle {r} fill="#fff" />
			<g class="blick">
				<g class="irr">
					<g class="pupille">
						<circle r={pupille} fill="#1c1340" />
						<circle
							class="glanz"
							cx={-pupille * 0.35}
							cy={-pupille * 0.4}
							r={pupille * 0.34 * glanz}
							fill="#fff"
						/>
						<circle
							class="glanz fein"
							cx={pupille * 0.36}
							cy={pupille * 0.36}
							r={pupille * 0.16 * glanz}
							fill="#fff"
						/>
					</g>
				</g>
			</g>
			{@render drin?.()}
			<g class="blinzel">
				<g class="lid oben">
					<circle cy={-(r + lid + 4)} r={lid} />
					<path
						class="lidstrich"
						d="M{-r * 0.62} {-zu + r * 0.1}Q0 {-zu + r * 0.66} {r * 0.62} {-zu + r * 0.1}"
					/>
				</g>
			</g>
			<g class="lid unten">
				<circle cy={r + lid + 4} r={lid} />
				<path
					class="lidstrich"
					d="M{-r * 0.62} {zu + r * 0.3}Q0 {zu - r * 0.5} {r * 0.62} {zu + r * 0.3}"
				/>
			</g>
		</g>
		{@render davor?.()}
	</g>
</g>
