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
		'M118 4C124 34 158 66 176 100C198 142 172 198 110 198C48 198 22 142 44 100C58 72 96 44 108 22C111 16 114 8 118 4Z';
	const LACHEN = 'M-14 -4Q0 2 14 -4Q12 14 0 14Q-12 14 -14 -4Z';
	const HEULEN = 'M-15 11Q-13 -9 0 -9Q13 -9 15 11Q0 4 -15 11Z';
	const SPRITZER = [
		[20, 150, 100],
		[200, 146, -100],
		[26, 96, 130],
		[196, 92, -130],
		[84, 6, 160],
		[150, 10, -160]
	] as const;

	const uid = $props.id();
</script>

<Rahmen schatten={64}>
	{#snippet boden()}
		<ellipse class="pfuetze gleitet" cx="110" cy="235" rx="50" ry="6" />
	{/snippet}
	{#snippet beine()}
		<Bein seite="links" x={90} /><Bein seite="rechts" x={130} />
	{/snippet}
	<clipPath id="{uid}-rumpf"><path d={RUMPF} /></clipPath>
	<clipPath id="{uid}-lachen"><path d={LACHEN} /></clipPath>
	<clipPath id="{uid}-heulen"><path d={HEULEN} /></clipPath>
	<g class="extras hinten"><Sterne /></g>
	<g class="rumpf">
		<path
			d={RUMPF}
			fill="var(--schatten)"
			stroke="var(--rand)"
			stroke-width="3.5"
			stroke-linejoin="round"
		/>
		<g clip-path="url(#{uid}-rumpf)">
			<ellipse cx="94" cy="104" rx="76" ry="104" fill="var(--koerperfarbe)" />
			<path
				d="M60 100Q68 74 90 54"
				fill="none"
				stroke="var(--schatten)"
				stroke-width="8"
				stroke-linecap="round"
				opacity=".7"
			/>
			<circle class="fein" cx="55" cy="118" r="4.5" fill="var(--schatten)" opacity=".7" />
		</g>
	</g>
	<g class="gesicht">
		<ellipse class="backe" cx="56" cy="152" rx="13" ry="8" />
		<ellipse class="backe" cx="164" cy="152" rx="13" ry="8" />
		<path class="strom" d="M76 148C72 168 76 184 78 195" />
		<path class="strom" d="M144 148C148 168 144 184 142 195" />
		<Auge seite="links" x={84} y={122} r={26} pupille={15} ring={4} glanz={1.25} drin={wasser} />
		<Auge seite="rechts" x={136} y={122} r={26} pupille={15} ring={4} glanz={1.25} drin={wasser} />
		<g transform="translate(82 86)"><path class="braue links" d="M-9 2Q0 -4 9 0" /></g>
		<g transform="translate(138 86)"><path class="braue rechts" d="M-9 0Q0 -4 9 2" /></g>
		<g transform="translate(110 163)">
			<g class="mund m-wartet">
				<path class="strich" d="M-7 1q3.5 -5 7 0t7 0" stroke-width="5" />
			</g>
			<g class="mund m-laeuft m-schlaeft">
				<ellipse rx="6" ry="7" fill="#1c1340" />
				<ellipse cy="3.5" rx="3.5" ry="2.5" fill="#ff5f6d" />
			</g>
			<g class="mund m-fragt"><circle cx="-4" r="4.2" fill="#1c1340" /></g>
			<g class="mund m-sieg">
				<path d={LACHEN} fill="#1c1340" />
				<ellipse cx="0" cy="13" rx="9" ry="5.5" fill="#ff5f6d" clip-path="url(#{uid}-lachen)" />
			</g>
			<g class="mund m-pech">
				<path d={HEULEN} fill="#1c1340" />
				<ellipse cx="0" cy="9" rx="8" ry="5" fill="#ff5f6d" clip-path="url(#{uid}-heulen)" />
			</g>
			<g class="mund m-blubbern">
				<ellipse rx="5" ry="6" fill="#1c1340" />
				<g transform="translate(4 -2)">
					<g class="blase">
						<circle
							cx="12"
							cy="-6"
							r="13"
							fill="#fff"
							stroke="var(--rand)"
							stroke-width="2.5"
							opacity=".95"
						/>
						<path
							d="M6 -13q4 -4 9 -3"
							fill="none"
							stroke="var(--schatten)"
							stroke-width="2.5"
							stroke-linecap="round"
						/>
					</g>
				</g>
			</g>
		</g>
	</g>
	<g class="arme">
		<Arm seite="links" x={36} y={140} unter={26} />
		<Arm seite="rechts" x={184} y={140} unter={26} />
	</g>
	<g class="extras">
		{#each SPRITZER as [x, y, winkel], nr (nr)}
			<g transform="translate({x} {y}) rotate({winkel})">
				<path class="spritzer" style:--nr={nr} d={TROPFENFORM} />
			</g>
		{/each}
		<g transform="translate(196 16)">
			<g class="ausruf">
				<path d="M0 -22V2" stroke="var(--glieder)" stroke-width="8" stroke-linecap="round" />
				<circle cy="16" r="5" fill="var(--glieder)" />
			</g>
		</g>
		<Fragezeichen x={200} y={14} />
		<Zetts x={172} y={30} />
	</g>
</Rahmen>

{#snippet wasser()}
	<g class="wasser gleitet"><ellipse cy="24.7" rx="26" ry="13" /></g>
{/snippet}
