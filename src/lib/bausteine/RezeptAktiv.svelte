<script lang="ts">
	import type { Thekenstand } from '#lib/getraenkweg.svelte.ts';
	import type { Person } from '#lib/server/rezeptbuch/index.ts';
	import type { Dran } from '#lib/server/theke/index.ts';
	import { rezepteadresse } from '#lib/rezepteadresse.ts';
	import { mutigworte, wartesatz } from '#lib/mutigsaetze.ts';
	import { claudesTippAufDieMaschine } from '#lib/rezeptweg.svelte.ts';
	import { tippworte, unterschied } from '#lib/tippsaetze.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import Heldenbuehne from './Heldenbuehne.svelte';
	import Knopf from './Knopf.svelte';
	import Muehle from './Muehle.svelte';
	import Shotband from './Shotband.svelte';
	import Vorschlagskarte from './Vorschlagskarte.svelte';
	import VonClaude from './VonClaude.svelte';
	import Waagenanzeige from './Waagenanzeige.svelte';

	type Props = {
		figur: NonNullable<Person['figur']>;
		dran: NonNullable<Thekenstand['stand']['dran']>;
		theke: Thekenstand;
		shotLaeuft: boolean;
		wieBisher: (rezeptversionId: number) => void;
	};

	let { figur, dran, theke, shotLaeuft, wieBisher }: Props = $props();

	let ueberschrift: HTMLHeadingElement;
	let muehlenteil = $state<Muehle>();
	let probieren = $state.raw<{ status: 'ruht'; meldung?: string } | { status: 'laeuft' }>({
		status: 'ruht'
	});

	const OHNE_MAHLGRAD = 'Ohne Mahlgrad zeichne ich den Shot nicht auf.';

	const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
	const waage = waageHolen();
	const ohneUebertragen = $derived(dran.uebertragung === 'ohne-uebertragen');
	const muehle = $derived(shotLaeuft ? null : dran.muehle);
	const claudesTipp = $derived(shotLaeuft ? null : dran.claudesTipp);
	const mutiges = $derived(shotLaeuft ? null : dran.mutiges);
	const meldung = $derived(probieren.status === 'ruht' ? probieren.meldung : undefined);
	const ohneMahlgrad = $derived(kenntMahlgrad(dran.mahlgrad) ? undefined : OHNE_MAHLGRAD);
	const istVerbunden = $derived(waage.zustand.verbindung === 'verbunden');

	async function tippProbieren(kennung: string) {
		if (probieren.status === 'laeuft') return;
		const { kuerzel, getraenk, bohneId } = dran;
		probieren = { status: 'laeuft' };
		const wahl = { kuerzel, getraenk, bohneId, kennung };
		probieren = {
			status: 'ruht',
			meldung: await claudesTippAufDieMaschine(wahl, { theke, frisch: theke })
		};
	}

	function kenntMahlgrad(mahlgrad: Dran['mahlgrad']): boolean {
		if (mahlgrad.art === 'packung-leer') return mahlgrad.wert !== null;
		return mahlgrad.art === 'eingetragen';
	}

	function statt(mahlgrad: Exclude<Dran['mahlgrad'], { art: 'eingetragen' }>): string {
		switch (mahlgrad.art) {
			case 'packung-leer':
				return 'Die Packung ist inzwischen leer';
			case 'vorschlag':
				return `Vorschlag ${zahlen.format(mahlgrad.wert)}`;
			case 'fehlt':
				return 'Noch keiner eingetragen';
			default:
				return mahlgrad satisfies never;
		}
	}
</script>

<Heldenbuehne
	{figur}
	{dran}
	rezepte={rezepteadresse(dran)}
	knapp={ohneUebertragen || dran.zumProbieren !== null || claudesTipp !== null || mutiges !== null}
	klebt
>
	<h1
		tabindex="-1"
		{@attach (element: HTMLHeadingElement) => {
			ueberschrift = element;
		}}
	>
		{#if ohneUebertragen}
			Wähle am Display „{dran.profil}“
		{:else}
			{dran.profil} ist aktiv
		{/if}
	</h1>
	{#if ohneUebertragen && dran.aufDerMaschine.art === 'rezept'}
		<p class="liegt">Dort liegt noch Version {dran.aufDerMaschine.nummer}.</p>
	{/if}
	{#if dran.zumProbieren}
		{const { istVersuch, bisherigeId, bisherige, neue } = $derived(dran.zumProbieren)}
		<div class="neu">
			<p>{istVersuch ? 'Mutig heute' : 'Neu zum Probieren'}: {unterschied(bisherige, neue)}</p>
			{#if !shotLaeuft}
				<Knopf sanft klein onclick={() => wieBisher(bisherigeId)}>
					{istVersuch ? 'Doch normal' : 'Doch wie bisher'}
				</Knopf>
			{/if}
		</div>
	{/if}
	{#if muehle && dran.mahlgrad.art === 'eingetragen' && muehle.umstellenVon !== null}
		<p class="umstellen">
			Mühle umstellen: {zahlen.format(muehle.umstellenVon)} → {zahlen.format(dran.mahlgrad.wert)}
		</p>
	{/if}
	<dl>
		<div>
			<dt>
				Mahlgrad{#if muehle?.ersterVorschlag}, Vorschlag{/if}
			</dt>
			{#if dran.mahlgrad.art === 'eingetragen'}
				{const mahlgrad = $derived(zahlen.format(dran.mahlgrad.wert))}
				<dd class="zahl">
					{#if muehle}
						<button
							type="button"
							aria-label="Mahlgrad {mahlgrad} ändern"
							aria-disabled={muehlenteil?.istGesperrt()}
							onclick={() => muehlenteil?.fragen()}
						>
							{mahlgrad}
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M4.5 19.5l1-4.5L16 4.5l3.5 3.5L9 18.5z" />
							</svg>
						</button>
					{:else}
						{mahlgrad}
					{/if}
				</dd>
				{#if dran.mahlgradVonClaude}<dd><VonClaude /></dd>{/if}
			{:else if muehle?.ersterVorschlag}
				<dd class="zahl vorgeschlagen">{zahlen.format(muehle.ersterVorschlag.mahlgrad)}</dd>
			{:else}
				<dd class="zahl">–</dd>
				{#if !muehle}<dd class="statt">{statt(dran.mahlgrad)}</dd>{/if}
			{/if}
		</div>
		<div>
			<dt>Kaffee rein</dt>
			<dd class="zahl">{zahlen.format(dran.dosis)}<small>&nbsp;g</small></dd>
		</div>
	</dl>
	<Muehle
		bind:this={muehlenteil}
		{dran}
		{muehle}
		{theke}
		{shotLaeuft}
		fokusRetten={() => ueberschrift.focus()}
	/>
	{#if claudesTipp}
		{const { tipp, liegende } = $derived(claudesTipp)}
		<div class="tipp">
			<Vorschlagskarte {...tippworte(tipp, liegende, dran.getraenk)}>
				{#snippet knoepfe()}
					<Knopf
						klein
						sanft
						gesperrt={probieren.status === 'laeuft'}
						onclick={() => void tippProbieren(tipp.kennung)}
					>
						Probieren
					</Knopf>
				{/snippet}
			</Vorschlagskarte>
		</div>
	{/if}
	{#if mutiges}
		{const { entdecker, liegende } = $derived(mutiges)}
		{const { kennung, wartet } = $derived(entdecker)}
		<div class="tipp">
			<Vorschlagskarte {...mutigworte(entdecker, liegende)}>
				{#snippet knoepfe()}
					<Knopf
						klein
						sanft
						gesperrt={probieren.status === 'laeuft' || wartet !== null}
						onclick={() => void tippProbieren(kennung)}
					>
						Probieren
					</Knopf>
					{#if wartet}<p>{wartesatz(wartet)}</p>{/if}
				{/snippet}
			</Vorschlagskarte>
		</div>
	{/if}
	<div role="status">
		{#if meldung}<p class="meldung">{meldung}</p>{/if}
	</div>
	<p class="bohne">mit {dran.bohne}</p>
	{#snippet band()}
		{#if istVerbunden}
			<Waagenanzeige {dran} {shotLaeuft} {ohneMahlgrad} />
		{:else if shotLaeuft || ohneMahlgrad}
			<p class="nur-text" role="status">{shotLaeuft ? 'Shot läuft' : ohneMahlgrad}</p>
		{:else}
			<Shotband {dran} />
		{/if}
	{/snippet}
</Heldenbuehne>

<style>
	.liegt {
		margin-top: 0.25rem;
	}

	.neu {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		margin-top: 0.375rem;
		font-size: clamp(0.9375rem, 0.65rem + 1.2vw, 1.625rem);
		text-align: left;
		text-wrap: balance;

		& ~ dl {
			margin-block: 0.75rem 0.5rem;
		}
	}

	.umstellen {
		width: fit-content;
		margin: 0.5rem auto 0;
		padding: 0.25rem 1.25rem;
		border-radius: 1.5rem;
		background: var(--haupt);
		color: var(--auf-haupt);
		font-size: 1.25em;
		font-weight: 800;
	}

	.tipp {
		margin-bottom: 0.75rem;
	}

	.meldung {
		width: fit-content;
		margin: 0 auto 0.75rem;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.75rem clamp(1.25rem, 5.5vw, 4.375rem);
		margin: 0.75rem 0 0.5rem;
	}

	dt {
		font-size: clamp(1.125rem, 0.8rem + 1.35vw, 2.125rem);
		font-weight: 700;
	}

	dd {
		margin: 0;
	}

	.zahl {
		font-size: min(5.25rem, 21vw);
		font-weight: 800;
		line-height: 0.95;
		letter-spacing: -0.04em;
		white-space: nowrap;
	}

	.zahl small {
		font-size: 0.38em;
		letter-spacing: 0;
	}

	.vorgeschlagen {
		opacity: 0.6;
	}

	.statt {
		max-width: 11em;
	}

	button {
		display: flex;
		align-items: start;
		gap: 0.25rem;
		padding: 0;
		border: 0;
		border-radius: 1.5rem;
		background: none;
		color: inherit;
		font: inherit;
		letter-spacing: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	button[aria-disabled='true'] {
		opacity: 0.5;
		cursor: default;
	}

	svg {
		width: 1.375rem;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.4;
		stroke-linejoin: round;
	}

	.nur-text {
		padding-top: clamp(2.25rem, 1.5rem + 3.2vw, 5rem);
	}

	.bohne {
		overflow-wrap: anywhere;
	}

	@media (width >= 700px) {
		.neu {
			justify-content: start;
			gap: 1.25rem;
		}

		.umstellen,
		.meldung {
			margin-inline: 0;
		}

		.umstellen {
			margin-top: 1rem;
			padding-block: 0.5rem;
		}

		dl {
			justify-content: start;
			margin-block: 1.25rem 0.75rem;
		}

		.zahl {
			font-size: clamp(5.25rem, 12.5vw, 10rem);
		}
	}
</style>
