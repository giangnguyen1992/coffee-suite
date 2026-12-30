<script lang="ts">
	import Arm from './Arm.svelte';
	import Auge from './Auge.svelte';
	import Bein from './Bein.svelte';
	import Fragezeichen from './Fragezeichen.svelte';
	import Herz from './Herz.svelte';
	import Rahmen from './Rahmen.svelte';
	import Sterne from './Sterne.svelte';
	import Zetts from './Zetts.svelte';

	const RUMPF =
		'M14 176C6 110 50 40 110 40C170 40 214 110 206 176C205 190 190 192 184 180C172 158 146 150 110 150C74 150 48 158 36 180C30 192 15 190 14 176Z';
	const LACHEN = 'M-13 -3Q0 3 13 -3Q11 13 0 13Q-11 13 -13 -3Z';
	const LIPPEN = 'M-7 -2C-7 -7 -1 -7 0 -3C1 -7 7 -7 7 -2C7 4 2 6 0 7C-2 6 -7 4 -7 -2Z';
	const BART = 'M0 0C8 8 22 8 28 -2C32 -9 26 -15 21 -11';
	const WIMPERN = 'M-13 -8l-7 -5M-15.5 -2l-8 -1M-9 -12.5l-4 -7';
	const KRUEMEL = [
		[28, 188, 44, ''],
		[64, 160, 70, 'einzeln'],
		[152, 158, 72, ''],
		[190, 186, 46, 'einzeln'],
		[112, 154, 76, '']
	] as const;

	const uid = $props.id();
</script>

<Rahmen schatten={58}>
	{#snippet beine()}
		<Bein seite="links" x={94} y={140} lang={81} /><Bein seite="rechts" x={126} y={140} lang={81} />
	{/snippet}
	<clipPath id="{uid}-rumpf"><path d={RUMPF} /></clipPath>
	<clipPath id="{uid}-lachen"><path d={LACHEN} /></clipPath>
	<g class="extras hinten"><Sterne /></g>
	<g class="rumpf">
		<path d={RUMPF} fill="var(--schatten)" />
		<g clip-path="url(#{uid}-rumpf)">
			<path d="M46 30H174Q190 120 168 200H52Q30 120 46 30Z" fill="var(--mitte)" />
			<path d="M76 30H144Q156 100 140 200H80Q64 100 76 30Z" fill="var(--koerperfarbe)" />
			<g fill="none" stroke="var(--schatten)" stroke-width="5" stroke-linecap="round">
				<path d="M77 44Q65 100 81 153" /><path d="M143 44Q155 100 139 153" />
				<path d="M47 64Q31 120 51 166" /><path d="M173 64Q189 120 169 166" />
				<path class="fein" d="M24 112Q22 142 32 172" />
				<path class="fein" d="M196 112Q198 142 188 172" />
			</g>
			<g fill="none" stroke="#fff6ea" stroke-linecap="round" opacity=".55">
				<path d="M90 50Q110 44 128 50" stroke-width="7" />
				<path d="M56 62Q62 54 70 50" stroke-width="6" />
				<path d="M150 50Q158 54 164 62" stroke-width="6" />
				<path class="fein" d="M30 96Q34 84 40 78" stroke-width="5" />
				<path class="fein" d="M180 78Q186 84 190 96" stroke-width="5" />
			</g>
			<g class="fein" fill="var(--schatten)" opacity=".7">
				<circle cx="60" cy="118" r="2.2" /><circle cx="164" cy="130" r="2.2" /><circle
					cx="40"
					cy="146"
					r="2"
				/><circle cx="178" cy="110" r="2" /><circle cx="96" cy="144" r="1.8" />
			</g>
		</g>
	</g>
	{#each KRUEMEL as [x, y, fall, art], nr (nr)}
		<g transform="translate({x} {y})">
			<rect
				class={['kruemel', art]}
				style:--nr={nr}
				style:--fall={fall}
				x="-3"
				y="-2.5"
				width="6"
				height="5"
				rx="1.5"
			/>
		</g>
	{/each}
	<g transform="translate(0 -7) rotate(-9 110 40)">
		<g class="muetze gleitet">
			<path
				d="M112 20q1 -9 8 -10"
				fill="none"
				stroke="var(--akzent-dunkel)"
				stroke-width="5"
				stroke-linecap="round"
			/>
			<path
				d="M62 46C56 26 84 14 114 16C142 18 162 30 156 46C140 55 82 56 62 46Z"
				fill="var(--akzent)"
			/>
			<path
				d="M62 46C82 56 140 55 156 46"
				fill="none"
				stroke="var(--akzent-dunkel)"
				stroke-width="6"
				stroke-linecap="round"
			/>
			<path
				class="fein"
				d="M80 28Q96 20 116 22"
				fill="none"
				stroke="#fff6ea"
				stroke-width="4"
				stroke-linecap="round"
				opacity=".45"
			/>
		</g>
	</g>
	<g class="gesicht">
		<ellipse class="backe" cx="70" cy="114" rx="9" ry="6" />
		<ellipse class="backe" cx="150" cy="114" rx="9" ry="6" />
		<Auge seite="links" x={92} y={92} r={14} pupille={6} ring={3.5} davor={wimpernLinks} />
		<Auge seite="rechts" x={128} y={92} r={14} pupille={6} ring={3.5} davor={wimpernRechts} />
		<g transform="translate(92 67)"><path class="braue links" d="M-13 3Q-2 -8 13 0" /></g>
		<g transform="translate(128 67)"><path class="braue rechts" d="M-13 0Q2 -8 13 3" /></g>
		<g transform="translate(136 106)">
			<path class="traene" d="M0 -6C4 0 4 5 0 5C-4 5 -4 0 0 -6Z" />
		</g>
		<g class="maske blendet">
			<path d="M60 92H160" stroke="var(--akzent-dunkel)" stroke-width="4" stroke-linecap="round" />
			<path
				d="M72 80Q110 72 148 80Q155 92 148 104Q110 112 72 104Q65 92 72 80Z"
				fill="var(--akzent)"
			/>
			<path
				d="M82 92q10 8 20 0M118 92q10 8 20 0"
				fill="none"
				stroke="#fff6ea"
				stroke-width="3.5"
				stroke-linecap="round"
			/>
		</g>
		<g transform="translate(110 117)">
			<g class="bart rechts gleitet"><path d={BART} /></g>
			<g transform="scale(-1 1)"><g class="bart links gleitet"><path d={BART} /></g></g>
		</g>
		<g transform="translate(110 135)">
			<g class="mund m-wartet m-schlaeft"><path class="lippen" d={LIPPEN} /></g>
			<g class="mund m-laeuft">
				<ellipse rx="6" ry="7" fill="#1c1340" stroke="var(--akzent)" stroke-width="3" />
			</g>
			<g class="mund m-fragt">
				<path class="lippen" transform="translate(6 0) rotate(-14) scale(0.85)" d={LIPPEN} />
			</g>
			<g class="mund m-sieg">
				<path d={LACHEN} fill="#1c1340" />
				<ellipse cx="0" cy="12" rx="8" ry="5" fill="#ff5f6d" clip-path="url(#{uid}-lachen)" />
			</g>
			<g class="mund m-pech">
				<ellipse cy="2" rx="7" ry="10" fill="#1c1340" />
				<ellipse cy="8" rx="4" ry="3" fill="#ff5f6d" />
			</g>
			<g class="mund m-kuss"><path class="lippen" transform="scale(1.5)" d={LIPPEN} /></g>
		</g>
	</g>
	<g class="arme">
		<Arm seite="links" x={38} y={116} ober={30} unter={28} />
		<Arm seite="rechts" x={182} y={116} ober={30} unter={28} />
	</g>
	<g class="extras">
		<Fragezeichen x={204} y={10} />
		<Herz x={170} y={110} nr={0} groesse={1.4} />
		<Herz x={196} y={84} nr={1} />
		<Herz x={210} y={120} nr={2} groesse={0.8} />
		<Zetts x={176} y={16} />
	</g>
</Rahmen>

{#snippet wimpernLinks()}
	<path class="wimpern" d={WIMPERN} />
{/snippet}

{#snippet wimpernRechts()}
	<path class="wimpern" transform="scale(-1 1)" d={WIMPERN} />
{/snippet}
