<script lang="ts">
	import Arm from './Arm.svelte';
	import Auge from './Auge.svelte';
	import Bein from './Bein.svelte';
	import Fragezeichen from './Fragezeichen.svelte';
	import Rahmen from './Rahmen.svelte';
	import Sterne from './Sterne.svelte';
	import Zetts from './Zetts.svelte';

	const OBEN = 'M46 56H174L158 144H62Z';
	const UNTEN = 'M66 150H154L172 198H48Z';
	const HA = 'M-22 -10H22L16 14Q0 20 -16 14Z';
	const BRUELL = 'M-25 -12H25L19 17Q0 25 -19 17Z';
	const WOLKEN = [
		[8, 52, 1, 'tuelle'],
		[-8, 38, 1.3, 'tuelle'],
		[34, 34, 1.2, 'schnarcher'],
		[188, 34, 1.2, ''],
		[110, -2, 1, 'pfiff'],
		[112, -20, 1.3, 'pfiff'],
		[108, -36, 1.6, 'pfiff']
	] as const;

	const uid = $props.id();
</script>

<Rahmen schatten={66}>
	{#snippet beine()}
		<Bein seite="links" x={88} /><Bein seite="rechts" x={132} />
	{/snippet}
	<clipPath id="{uid}-ha"><path d={HA} /></clipPath>
	<clipPath id="{uid}-bruell"><path d={BRUELL} /></clipPath>
	<g class="extras hinten">
		<Sterne />
		{#each WOLKEN as [x, y, groesse, art], nr (nr)}
			<g transform="translate({x} {y}) scale({groesse})">
				<g class={['puff', art]} style:--nr={nr}>
					<circle r="9" /><circle cx="10" cy="-4" r="7" /><circle cx="-9" cy="-3" r="6" />
				</g>
			</g>
		{/each}
	</g>
	<path class="griff" d="M168 70h30l-9 60" />
	<path
		class="fein"
		d="M176 70h18"
		fill="none"
		stroke="#fff6ea"
		stroke-width="3"
		stroke-linecap="round"
		opacity=".5"
	/>
	<path
		d="M54 60L22 64L60 100Z"
		fill="var(--koerperfarbe)"
		stroke="var(--koerperfarbe)"
		stroke-width="6"
		stroke-linejoin="round"
	/>
	<path d="M30 66L52 86" stroke="var(--schatten)" stroke-width="5" stroke-linecap="round" />
	<g class="rumpf">
		<path
			d={UNTEN}
			fill="var(--koerperfarbe)"
			stroke="var(--koerperfarbe)"
			stroke-width="6"
			stroke-linejoin="round"
		/>
		<path d="M90 150H130L136 198H84Z" fill="var(--hell)" />
		<path
			d="M130 150H154L172 198H136Z"
			fill="var(--schatten)"
			stroke="var(--schatten)"
			stroke-width="6"
			stroke-linejoin="round"
		/>
		<circle
			class="fein"
			cx="152"
			cy="178"
			r="5"
			fill="#ffd53d"
			stroke="var(--rand)"
			stroke-width="2.5"
		/>
		<path
			d={OBEN}
			fill="var(--koerperfarbe)"
			stroke="var(--koerperfarbe)"
			stroke-width="6"
			stroke-linejoin="round"
		/>
		<path d="M82 56H138L132 144H88Z" fill="var(--hell)" />
		<path
			d="M138 56H174L158 144H132Z"
			fill="var(--schatten)"
			stroke="var(--schatten)"
			stroke-width="6"
			stroke-linejoin="round"
		/>
		<path
			class="fein"
			d="M58 70L66 128"
			stroke="#fff6ea"
			stroke-width="5"
			stroke-linecap="round"
			opacity=".6"
		/>
		<rect x="58" y="141" width="104" height="12" rx="6" fill="var(--rand)" />
		<path
			class="fein"
			d="M66 145H96"
			stroke="#fff6ea"
			stroke-width="2.5"
			stroke-linecap="round"
			opacity=".5"
		/>
	</g>
	<g class="deckel gleitet">
		<path
			d="M44 56L110 28L176 56Z"
			fill="var(--koerperfarbe)"
			stroke="var(--koerperfarbe)"
			stroke-width="6"
			stroke-linejoin="round"
		/>
		<path
			d="M110 28L176 56H110Z"
			fill="var(--schatten)"
			stroke="var(--schatten)"
			stroke-width="6"
			stroke-linejoin="round"
		/>
		<path d="M42 57H178" stroke="var(--rand)" stroke-width="6" stroke-linecap="round" />
		<circle cx="110" cy="22" r="10" fill="#2b2350" />
		<circle class="fein" cx="107" cy="19" r="3" fill="#fff6ea" opacity=".6" />
	</g>
	<g class="gesicht">
		<Auge seite="links" x={88} y={92} r={16} pupille={6.5} ring={4} />
		<Auge seite="rechts" x={132} y={92} r={16} pupille={6.5} ring={4} />
		<g transform="translate(86 70)"><path class="braue links" d="M-17 -6L15 5" /></g>
		<g transform="translate(134 70)"><path class="braue rechts" d="M-15 5L17 -6" /></g>
		<g transform="translate(156 68)">
			<path class="ader" d="M-7 -3q4 -1 4 -5M3 -8q1 4 5 4M8 2q-4 1 -4 5M-2 8q-1 -4 -5 -4" />
		</g>
		<g transform="translate(110 122)">
			<g class="mund m-wartet m-laeuft">
				<rect x="-21" y="-9" width="42" height="18" rx="7" fill="#1c1340" />
				<rect x="-17" y="-5.5" width="34" height="11" rx="3" fill="#fff6ea" />
				<path
					d="M-8.5 -5.5V5.5M0 -5.5V5.5M8.5 -5.5V5.5M-17 0H17"
					stroke="#1c1340"
					stroke-width="2"
				/>
				<path class="strich" d="M-23 4q-4 2 -4 7M23 4q4 2 4 7" stroke-width="4" />
			</g>
			<g class="mund m-fragt"><path class="strich" d="M-15 3L9 -4l7 5" stroke-width="6.5" /></g>
			<g class="mund m-sieg">
				<path d={HA} fill="#1c1340" />
				<g clip-path="url(#{uid}-ha)">
					<ellipse cx="0" cy="16" rx="12" ry="7" fill="#ff5f6d" />
					<path d="M-22 -10H22V-3H-22Z" fill="#fff6ea" />
				</g>
			</g>
			<g class="mund m-pech">
				<path d={BRUELL} fill="#1c1340" />
				<g clip-path="url(#{uid}-bruell)">
					<ellipse cx="0" cy="18" rx="13" ry="8" fill="#ff5f6d" />
					<path
						d="M-25 -13h50l-6.25 9l-6.25 -9l-6.25 9l-6.25 -9l-6.25 9l-6.25 -9l-6.25 9Z"
						fill="#fff6ea"
					/>
				</g>
			</g>
			<g class="mund m-schlaeft">
				<path class="strich" d="M-13 2H3" stroke-width="6" />
				<circle cx="11" cy="2" r="5" fill="#1c1340" />
			</g>
		</g>
	</g>
	<g class="arme"><Arm seite="links" x={56} y={114} /><Arm seite="rechts" x={164} y={114} /></g>
	<g class="extras">
		<Fragezeichen x={200} y={4} />
		<Zetts x={184} y={14} />
	</g>
</Rahmen>
