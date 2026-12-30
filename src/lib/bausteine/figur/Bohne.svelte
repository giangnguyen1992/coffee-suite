<script lang="ts">
	import Arm from './Arm.svelte';
	import Auge from './Auge.svelte';
	import Bein from './Bein.svelte';
	import { TROPFENFORM } from './formen';
	import Fragezeichen from './Fragezeichen.svelte';
	import Rahmen from './Rahmen.svelte';
	import Sterne from './Sterne.svelte';
	import Zetts from './Zetts.svelte';

	const RUMPF =
		'M112 12C160 12 190 58 188 110C186 162 154 198 108 198C62 198 32 160 32 108C32 56 64 12 112 12Z';
	const LACHEN = 'M-36 -12Q0 -2 36 -12Q34 34 0 34Q-34 34 -36 -12Z';
	const GRINSEN = 'M-34 -8Q0 6 36 -15Q30 28 -4 26Q-28 23 -34 -8Z';
	const BLITZ = 'M2 -11L-6 1H0L-2 11L7 -2H1Z';
	const BLITZE = [
		[12, 34, -24],
		[208, 20, 26],
		[226, 98, 12],
		[-8, 104, -12]
	] as const;
	const SCHWEISS = [
		[26, 44, 135],
		[198, 36, -135],
		[12, 78, 100]
	] as const;

	const uid = $props.id();
</script>

<Rahmen>
	{#snippet beine()}
		<Bein seite="links" x={86} /><Bein seite="rechts" x={134} />
	{/snippet}
	<clipPath id="{uid}-rumpf"><path d={RUMPF} /></clipPath>
	<clipPath id="{uid}-lachen"><path d={LACHEN} /></clipPath>
	<clipPath id="{uid}-grinsen"><path d={GRINSEN} /></clipPath>
	<g class="extras hinten"><Sterne /></g>
	<g class="rumpf">
		<path d={RUMPF} fill="var(--schatten)" />
		<g clip-path="url(#{uid}-rumpf)">
			<ellipse cx="95" cy="95" rx="80" ry="98" fill="var(--koerperfarbe)" />
			<g class="fein" fill="var(--schatten)" opacity=".55">
				<circle cx="58" cy="152" r="4" /><circle cx="76" cy="174" r="3" /><circle
					cx="142"
					cy="172"
					r="4"
				/><circle cx="48" cy="128" r="2.5" /><circle cx="122" cy="186" r="3" /><circle
					cx="96"
					cy="166"
					r="2"
				/>
			</g>
			<path
				d="M52 80Q58 46 86 31"
				fill="none"
				stroke="#fff6ea"
				stroke-width="9"
				stroke-linecap="round"
				opacity=".4"
			/>
			<circle class="fein" cx="47" cy="100" r="5" fill="#fff6ea" opacity=".4" />
		</g>
		<path
			d="M117 12C101 26 124 38 108 54"
			fill="none"
			stroke="var(--rand)"
			stroke-width="9"
			stroke-linecap="round"
		/>
		<path
			class="fein"
			d="M123 15C109 27 130 38 115 52"
			fill="none"
			stroke="#fff6ea"
			stroke-width="2.5"
			stroke-linecap="round"
			opacity=".3"
		/>
	</g>
	<g transform="translate(116 14)">
		<g class="tolle">
			<path
				d="M0 0C-4 -19 16 -29 22 -17C26 -7 12 -5 12 -13"
				fill="none"
				stroke="var(--rand)"
				stroke-width="7"
				stroke-linecap="round"
			/>
		</g>
	</g>
	<g class="gesicht">
		<ellipse class="backe" cx="50" cy="126" rx="12" ry="7.5" />
		<ellipse class="backe" cx="172" cy="122" rx="12" ry="7.5" />
		<Auge seite="links" x={80} y={86} r={24} pupille={10} />
		<Auge seite="rechts" x={135} y={80} r={30} pupille={12.5} />
		<g transform="translate(78 50)"><path class="braue links" d="M-17 2Q-2 -9 16 -1" /></g>
		<g transform="translate(138 37)"><path class="braue rechts" d="M-18 -1Q2 -10 20 3" /></g>
		<g transform="translate(108 140)">
			<g class="mund m-wartet">
				<path d={GRINSEN} fill="#1c1340" />
				<ellipse cx="2" cy="27" rx="17" ry="11" fill="#ff5f6d" clip-path="url(#{uid}-grinsen)" />
			</g>
			<g class="mund m-laeuft">
				<ellipse cx="2" cy="6" rx="11" ry="14" fill="#1c1340" />
				<ellipse cx="2" cy="14" rx="6" ry="4.5" fill="#ff5f6d" />
			</g>
			<g class="mund m-fragt">
				<path class="strich" d="M-12 8Q4 -5 22 3" />
				<path class="strich" d="M22 3q5 -1 5 -7" stroke-width="5" />
			</g>
			<g class="mund m-sieg">
				<path d={LACHEN} fill="#1c1340" />
				<ellipse cx="0" cy="30" rx="20" ry="13" fill="#ff5f6d" clip-path="url(#{uid}-lachen)" />
			</g>
			<g class="mund m-pech">
				<path class="strich" d="M-26 6q6.5 -11 13 0t13 0t13 0t13 0" stroke-width="6.5" />
			</g>
			<g class="mund m-schlaeft">
				<ellipse cx="0" cy="4" rx="6.5" ry="7.5" fill="#1c1340" />
				<g transform="translate(5 2)">
					<g class="blase">
						<circle
							cx="12"
							cy="-6"
							r="13"
							fill="#bfe3f5"
							stroke="#fff"
							stroke-width="2"
							opacity=".9"
						/>
						<path
							d="M6 -13q4 -4 9 -3"
							fill="none"
							stroke="#fff"
							stroke-width="2.5"
							stroke-linecap="round"
						/>
					</g>
				</g>
			</g>
		</g>
	</g>
	<g class="arme"><Arm seite="links" x={40} y={118} /><Arm seite="rechts" x={181} y={116} /></g>
	<g class="extras">
		{#each BLITZE as [x, y, winkel], nr (nr)}
			<g transform="translate({x} {y}) rotate({winkel})">
				<path class="blitz" style:--nr={nr} d={BLITZ} />
			</g>
		{/each}
		<Fragezeichen x={200} y={-4} />
		{#each SCHWEISS as [x, y, winkel], nr (nr)}
			<g transform="translate({x} {y}) rotate({winkel})">
				<path class="schweiss" style:--nr={nr} d={TROPFENFORM} />
			</g>
		{/each}
		<Zetts x={178} y={8} />
	</g>
</Rahmen>
