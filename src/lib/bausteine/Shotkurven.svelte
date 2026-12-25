<script lang="ts">
	import { druckBei, PLAN_VOR_TROPFEN, type Druckplan } from '#lib/shot/druckplan.ts';
	import { endeVon, wertBei, type Messreihe, type Messwert } from '#lib/shot/messreihe.ts';

	type Props = {
		reihe: Messreihe;
		vergleich: { reihe: Messreihe; wann: string } | undefined;
		zielmenge: number;
		plan: Druckplan;
	};
	type Feld = { oben: number; unten: number; bis: number };

	let { reihe: eigene, vergleich, zielmenge, plan }: Props = $props();

	const uid = $props.id();
	const ZEITLEISTE = 396;
	const LUFT = 1.08;
	const FLUSSFENSTER_MS = 600;
	const zahl = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
	const messzahl = new Intl.NumberFormat('de-DE', {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1
	});

	let breite = $state(0);
	let sekunde = $state<number>();

	const planende = $derived((plan.at(-1) ?? plan[0])[0]);
	const reihe = $derived(ohneAnlaufzacke(eigene));
	const vergleichsreihe = $derived(vergleich && ohneAnlaufzacke(vergleich.reihe));
	const reihen = $derived(vergleichsreihe ? [vergleichsreihe, reihe] : [reihe]);
	const bis = $derived(
		Math.ceil(
			Math.max(planende - PLAN_VOR_TROPFEN, ...reihen.map((eine) => endeVon(eine).ms / 1000))
		)
	);
	const striche = $derived.by(() => {
		const abstand = bis > 24 ? 10 : 5;
		return Array.from({ length: Math.floor(bis / abstand) + 1 }, (_, stelle) => stelle * abstand);
	});
	const hoechsterDruck = $derived(Math.max(...plan.map(([, bar]) => bar)));
	const hoechsterFluss = $derived(Math.max(...reihen.flat().map(({ fluss }) => fluss)));
	const gewicht = $derived<Feld>({
		oben: 28,
		unten: 176,
		bis: LUFT * Math.max(zielmenge, ...reihen.map((eine) => endeVon(eine).gramm))
	});
	const durchfluss = $derived<Feld>({ oben: 212, unten: 284, bis: LUFT * hoechsterFluss });
	const druck = $derived<Feld>({ oben: 320, unten: 388, bis: LUFT * hoechsterDruck });
	const marken = $derived([
		{ feld: gewicht, wert: zielmenge, einheit: 'g' },
		{ feld: durchfluss, wert: Math.max(1, Math.floor(hoechsterFluss)), einheit: 'g/s' },
		{ feld: druck, wert: hoechsterDruck, einheit: 'bar' }
	]);
	const planlinie = $derived(
		`M${plan.map(([ab, bar]) => `${x(ab - PLAN_VOR_TROPFEN)} ${y(druck, bar)}`).join('L')}`
	);
	const abgelesen = $derived.by(() => {
		if (sekunde === undefined) return;
		const imPlan = sekunde + PLAN_VOR_TROPFEN;
		return {
			sekunde,
			eigener: ablesen(reihe, sekunde),
			verglichener: vergleichsreihe && ablesen(vergleichsreihe, sekunde),
			bar: imPlan <= planende ? druckBei(plan, imPlan) : undefined
		};
	});
	const vorgelesen = $derived.by(() => {
		if (!abgelesen) return 'Noch nichts abgelesen';
		const { eigener, verglichener, bar } = abgelesen;
		return [
			`${messzahl.format(abgelesen.sekunde)} s`,
			eigener && messwertText(eigener),
			bar !== undefined && `${zahl.format(bar)} bar geplant`,
			verglichener && `Vergleich ${messwertText(verglichener)}`
		]
			.filter(Boolean)
			.join(', ');
	});

	function ohneAnlaufzacke([erster, ...weitere]: Messreihe): Messreihe {
		const berichtigen = (messwert: Messwert) =>
			messwert.ms < FLUSSFENSTER_MS
				? { ...messwert, fluss: (messwert.gramm * 1000) / FLUSSFENSTER_MS }
				: messwert;
		return [erster, ...weitere.map(berichtigen)];
	}

	function x(sekunden: number): number {
		return ((sekunden + PLAN_VOR_TROPFEN) / (bis + PLAN_VOR_TROPFEN)) * breite;
	}

	function y({ oben, unten, bis }: Feld, wert: number): number {
		return unten - (wert / bis) * (unten - oben);
	}

	function linie(eine: Messreihe, feld: Feld, wert: 'gramm' | 'fluss'): string {
		const punkte = eine.map((messwert) => `${x(messwert.ms / 1000)} ${y(feld, messwert[wert])}`);
		return `M0 ${feld.unten}L${punkte.join('L')}`;
	}

	function ablesen(eine: Messreihe, sekunden: number): Messwert | undefined {
		if (sekunden < 0) return { ms: sekunden * 1000, gramm: 0, fluss: 0 };
		const ende = aufZehntel(endeVon(eine).ms / 1000);
		if (sekunden === ende) return endeVon(eine);
		return sekunden < ende ? wertBei(eine, sekunden * 1000) : undefined;
	}

	function messwertText({ gramm, fluss }: Messwert): string {
		return `${messzahl.format(gramm)} g, ${messzahl.format(fluss)} g/s`;
	}

	function aufZehntel(sekunden: number): number {
		return Math.round(sekunden * 10) / 10;
	}

	function zeigen(ereignis: PointerEvent & { currentTarget: HTMLElement }) {
		const { left, width } = ereignis.currentTarget.getBoundingClientRect();
		const anteil = Math.min(1, Math.max(0, (ereignis.clientX - left) / width));
		sekunde = aufZehntel(anteil * (bis + PLAN_VOR_TROPFEN) - PLAN_VOR_TROPFEN);
	}
</script>

<ul>
	<li>Dieser Shot</li>
	{#if vergleich}<li class="alt">Vergleich, {vergleich.wann}</li>{/if}
</ul>

<div class="kurven" style:height="{ZEITLEISTE + 28}px" bind:clientWidth={breite}>
	<svg aria-hidden="true">
		<defs>
			<pattern
				id="{uid}-schraffur"
				width="9"
				height="9"
				patternUnits="userSpaceOnUse"
				patternTransform="rotate(45)"
			>
				<path class="strich" d="M0 0V9" />
			</pattern>
		</defs>
		{#if breite > 0}
			{#each striche as strich (strich)}
				<path class="raster" d="M{x(strich)} {gewicht.oben}V{druck.unten}" />
			{/each}
			{#each marken as { feld, wert, einheit } (einheit)}
				<path class="raster" d="M0 {feld.unten}H{breite}" />
				{#if feld !== gewicht}
					<path class="raster" d="M0 {y(feld, wert)}H{breite}" />
				{/if}
			{/each}
			<path class="soll" d="M0 {y(gewicht, zielmenge)}H{breite}" />
			<path d="{planlinie}V{druck.unten}H0Z" fill="url(#{uid}-schraffur)" />
			<path class="soll" d={planlinie} />
			{#each reihen as eine (eine)}
				<g class={['kurve', { alt: eine !== reihe }]}>
					<path d={linie(eine, gewicht, 'gramm')} />
					<path class="fluss" d={linie(eine, durchfluss, 'fluss')} />
				</g>
			{/each}
			{#if abgelesen}
				{const { eigener, verglichener } = $derived(abgelesen)}
				{const stelle = $derived(x(abgelesen.sekunde))}
				<path class="nadel" d="M{stelle} {gewicht.oben}V{druck.unten}" />
				{#each [verglichener, eigener] as messwert, i (i)}
					{#if messwert}
						<g class={['punkt', { alt: i === 0 }]}>
							<circle cx={stelle} cy={y(gewicht, messwert.gramm)} r="6" />
							<circle cx={stelle} cy={y(durchfluss, messwert.fluss)} r="6" />
						</g>
					{/if}
				{/each}
			{/if}
		{/if}
	</svg>
	<p class="titel" style:top="{gewicht.oben - 28}px">Gewicht</p>
	<p class="titel" style:top="{durchfluss.oben - 28}px">Durchfluss</p>
	<p class="titel" style:top="{druck.oben - 28}px">Druck <span>geplant, nicht gemessen</span></p>
	{#each marken as { feld, wert, einheit } (einheit)}
		<p class="marke" style:top="{y(feld, wert)}px">{zahl.format(wert)} {einheit}</p>
	{/each}
	{#if breite > 0}
		{#each striche as strich (strich)}
			<p class="zeit" style:left="{x(strich)}px" style:top="{ZEITLEISTE}px">
				{strich}{strich === striche.at(-1) ? ' s' : ''}
			</p>
		{/each}
	{/if}
	<input
		type="range"
		aria-label="Sekunde zum Ablesen"
		aria-valuetext={vorgelesen}
		min={-PLAN_VOR_TROPFEN}
		max={bis}
		step="0.1"
		value={sekunde ?? 0}
		onpointerdown={zeigen}
		onpointermove={zeigen}
		oninput={({ currentTarget }) => {
			sekunde = aufZehntel(currentTarget.valueAsNumber);
		}}
	/>
</div>

<div class="ablesung">
	{#if abgelesen}
		{const { eigener, verglichener, bar } = $derived(abgelesen)}
		<p>
			<b>{messzahl.format(abgelesen.sekunde)} s</b>
			{#if bar !== undefined}<span class="geplant">{zahl.format(bar)} bar geplant</span>{/if}
		</p>
		{#if eigener}<p class="wert">{messwertText(eigener)}</p>{/if}
		{#if verglichener}<p class="wert alt">{messwertText(verglichener)}</p>{/if}
	{:else}
		<p>Über die Kurven streichen zum Ablesen</p>
	{/if}
</div>

<style>
	ul {
		display: flex;
		flex-wrap: wrap;
		gap: 0.25rem 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li,
	.wert {
		--farbe: var(--kurve);
		display: flex;
		align-items: center;
		gap: 0.625rem;

		&::before {
			content: '';
			flex: none;
			width: 2.25rem;
			height: 0.4375rem;
			border-radius: 1rem;
			background: var(--farbe);
		}
	}

	.alt {
		--farbe: var(--kurve-alt);
	}

	.kurven {
		position: relative;
		margin-right: 3.25rem;
		font-size: clamp(1rem, 0.9rem + 0.3vw, 1.1875rem);
		line-height: 1.25;

		& p {
			position: absolute;
			white-space: nowrap;
			pointer-events: none;
		}
	}

	svg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: none;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.raster {
		stroke: currentColor;
		stroke-width: 1;
		opacity: 0.25;
	}

	.soll {
		stroke: currentColor;
		stroke-width: 3;
		stroke-dasharray: 0.5 7;
	}

	.strich {
		stroke: currentColor;
		stroke-width: 2;
		opacity: 0.35;
	}

	.kurve,
	.punkt {
		--farbe: var(--kurve);
		stroke: var(--farbe);
		stroke-width: 5;

		&.alt {
			--farbe: var(--kurve-alt);
		}
	}

	.kurve.alt {
		stroke-width: 3.5;
	}

	.fluss {
		stroke-width: 3;
	}

	.nadel {
		stroke: currentColor;
		stroke-width: 2.5;
	}

	.punkt {
		fill: var(--farbe);
		stroke: var(--tafel);
		stroke-width: 2;
	}

	.titel {
		font-weight: 800;

		& span {
			font-weight: 500;
		}
	}

	.marke {
		left: calc(100% + 0.5rem);
		font-size: 0.875rem;
		translate: 0 -50%;
	}

	.zeit {
		font-size: 0.875rem;
		translate: -50% 0;
	}

	input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		appearance: none;
		border-radius: 0.5rem;
		background: none;
		cursor: crosshair;
		touch-action: pan-y;

		&:focus-visible {
			outline-width: 0.1875rem;
			outline-offset: 0.125rem;
		}

		&::-webkit-slider-runnable-track {
			height: 100%;
			background: none;
		}

		&::-webkit-slider-thumb {
			appearance: none;
			width: 1px;
			height: 100%;
			background: none;
		}

		&::-moz-range-thumb {
			width: 1px;
			height: 100%;
			border: 0;
			background: none;
		}
	}

	.ablesung {
		display: flex;
		flex-wrap: wrap;
		align-content: start;
		gap: 0 1.5rem;
		min-height: 4em;
		font-variant-numeric: tabular-nums;
	}

	.geplant {
		margin-left: 0.75rem;
	}

	@media (width >= 1300px) {
		.ablesung {
			min-height: 1.4em;
			font-size: 1.25rem;
		}
	}
</style>
