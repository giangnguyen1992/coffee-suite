<script lang="ts">
	import Arm from './Arm.svelte';
	import Auge from './Auge.svelte';
	import Bein from './Bein.svelte';
	import { TROPFENFORM } from './formen';
	import Fragezeichen from './Fragezeichen.svelte';
	import Herz from './Herz.svelte';
	import Rahmen from './Rahmen.svelte';
	import Zetts from './Zetts.svelte';

	const RUMPF = 'M32 74H188V130C188 172 154 198 110 198C66 198 32 172 32 130Z';
	const SCHAUM =
		'M50 76C36 58 56 40 74 47C78 25 108 20 119 39C133 24 162 34 157 55C176 57 178 76 168 80C150 90 68 90 50 76Z';
	const LACHEN = 'M-22 -6Q0 1 22 -6Q20 22 0 22Q-20 22 -22 -6Z';
	const DAMPF = [
		[88, 8, 'M0 0q-9 -10 0 -20q9 -10 0 -20'],
		[132, 14, 'M0 0q-9 -10 0 -20q9 -10 0 -20'],
		[112, 0, 'M0 0q-7 -8 0 -16q7 -8 0 -16']
	] as const;

	const uid = $props.id();
</script>

<Rahmen schatten={66}>
	{#snippet beine()}
		<Bein seite="links" x={86} /><Bein seite="rechts" x={134} />
	{/snippet}
	<clipPath id="{uid}-rumpf"><path d={RUMPF} /></clipPath>
	<clipPath id="{uid}-schaum"><path d={SCHAUM} /></clipPath>
	<clipPath id="{uid}-lachen"><path d={LACHEN} /></clipPath>
	<g class="extras hinten">
		{#each DAMPF as [x, y, d], nr (nr)}
			<g transform="translate({x} {y})"><path class="dampf" style:--nr={nr} {d} /></g>
		{/each}
		<Herz x={84} y={-6} nr={0} groesse={1.3} />
		<Herz x={138} y={-16} nr={1} />
		<Herz x={112} y={-30} nr={2} groesse={0.8} />
	</g>
	<path class="henkel" d="M184 98h14a23 23 0 0 1 0 46h-16" />
	<path
		class="fein"
		d="M196 104a17 17 0 0 1 12 12"
		fill="none"
		stroke="#fff6ea"
		stroke-width="4"
		stroke-linecap="round"
		opacity=".45"
	/>
	<g class="rumpf">
		<path d={RUMPF} fill="var(--schatten)" />
		<g clip-path="url(#{uid}-rumpf)">
			<ellipse cx="92" cy="110" rx="86" ry="100" fill="var(--koerperfarbe)" />
			<path d="M20 172H200" stroke="var(--akzent)" stroke-width="9" />
			<path class="fein" d="M20 184H200" stroke="var(--akzent)" stroke-width="3.5" />
			<path
				d="M48 98V146"
				fill="none"
				stroke="#fff6ea"
				stroke-width="8"
				stroke-linecap="round"
				opacity=".55"
			/>
			<circle class="fein" cx="48" cy="160" r="4.5" fill="#fff6ea" opacity=".55" />
		</g>
		<ellipse cx="110" cy="74" rx="78" ry="15" fill="var(--rim)" />
		<ellipse cx="110" cy="75" rx="68" ry="10.5" fill="#6d2f1c" />
	</g>
	<g class="klecks">
		<path d="M56 78C54 92 60 100 58 114C57 124 68 124 68 114C68 102 72 92 70 78Z" fill="#6d2f1c" />
		<g transform="translate(63 128)">
			<path class="tropf" d="M0 -6C4 0 4 5 0 5C-4 5 -4 0 0 -6Z" fill="#6d2f1c" />
		</g>
	</g>
	<g class="schaum gleitet">
		<path d={SCHAUM} fill="#fffdf8" />
		<g clip-path="url(#{uid}-schaum)">
			<path d="M40 96C70 76 150 84 186 66V100H40Z" fill="#f0d9bb" />
			<path
				class="fein"
				d="M70 56q10 -8 22 -2M112 46q12 -8 24 0M140 62q10 -4 16 4"
				fill="none"
				stroke="#f0d9bb"
				stroke-width="4"
				stroke-linecap="round"
			/>
			<g class="fein" fill="#a34a24">
				<circle cx="84" cy="62" r="2" /><circle cx="100" cy="52" r="1.6" /><circle
					cx="124"
					cy="58"
					r="2"
				/><circle cx="146" cy="50" r="1.6" /><circle cx="112" cy="66" r="1.5" />
			</g>
		</g>
		<g transform="translate(108 30)">
			<g class="tolle">
				<path
					d="M0 4C-6 -14 18 -20 20 -6C21 2 12 4 10 -2"
					fill="none"
					stroke="#fffdf8"
					stroke-width="10"
					stroke-linecap="round"
				/>
				<path
					class="fein"
					d="M4 -2C2 -10 14 -13 15 -6"
					fill="none"
					stroke="#f0d9bb"
					stroke-width="2.5"
					stroke-linecap="round"
				/>
			</g>
		</g>
	</g>
	<g class="gesicht">
		<ellipse class="backe" cx="56" cy="144" rx="13" ry="8" />
		<ellipse class="backe" cx="164" cy="144" rx="13" ry="8" />
		<Auge seite="links" x={84} y={120} r={19} pupille={8.5} ring={4} davor={traenensack} />
		<Auge seite="rechts" x={136} y={120} r={19} pupille={8.5} ring={4} davor={traenensack} />
		<g transform="translate(82 92)"><path class="braue links" d="M-15 1Q-2 -6 15 3" /></g>
		<g transform="translate(138 92)"><path class="braue rechts" d="M-15 3Q2 -6 15 1" /></g>
		<g transform="translate(110 156)">
			<g class="mund m-wartet">
				<path class="strich" d="M-15 -1Q2 11 19 -7" />
				<path class="strich" d="M19 -7q5 -1 5 -6" stroke-width="4.5" />
			</g>
			<g class="mund m-laeuft">
				<ellipse cx="0" cy="3" rx="10" ry="11" fill="#1c1340" />
				<ellipse cx="0" cy="9" rx="5.5" ry="4" fill="#ff5f6d" />
			</g>
			<g class="mund m-fragt">
				<path class="strich" d="M-14 2q7 -7 14 0t14 0" stroke-width="6" />
			</g>
			<g class="mund m-sieg">
				<path d={LACHEN} fill="#1c1340" />
				<ellipse cx="0" cy="20" rx="13" ry="8" fill="#ff5f6d" clip-path="url(#{uid}-lachen)" />
			</g>
			<g class="mund m-pech"><path class="strich" d="M-16 7Q0 -8 16 7" /></g>
			<g class="mund m-schlaeft">
				<ellipse cx="0" cy="3" rx="6" ry="7" fill="#1c1340" />
				<g transform="translate(5 8)">
					<path class="sabber" d="M0 0C3 6 3 12 0 12C-3 12 -3 6 0 0Z" fill="#bfe3f5" />
				</g>
			</g>
			<g class="mund m-gaehnen">
				<ellipse cx="0" cy="4" rx="14" ry="19" fill="#1c1340" />
				<ellipse cx="0" cy="15" rx="9" ry="6.5" fill="#ff5f6d" />
				<path d="M0 -15v7" stroke="#ff5f6d" stroke-width="4" stroke-linecap="round" />
			</g>
		</g>
	</g>
	<g class="arme">
		<Arm seite="links" x={36} y={140} ober={24} unter={22} />
		<Arm seite="rechts" x={184} y={150} ober={24} unter={22} />
	</g>
	<g class="extras">
		<Fragezeichen x={200} y={4} />
		<g transform="translate(26 86) rotate(120)">
			<path class="schweiss" style:--nr={0} d={TROPFENFORM} />
		</g>
		<Zetts x={176} y={14} />
	</g>
</Rahmen>

{#snippet traenensack()}
	<path
		class="fein"
		d="M-13.3 26Q0 31 13.3 26"
		fill="none"
		stroke="var(--rand)"
		stroke-width="3"
		stroke-linecap="round"
		opacity=".55"
	/>
{/snippet}
