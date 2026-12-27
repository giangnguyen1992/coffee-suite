<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { goto } from '$app/navigation';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { BEUGUNG, GETRAENKE } from '#lib/getraenke.ts';
	import { KEINE_ANTWORT, UEBERHOLT } from '#lib/getraenkweg.svelte.ts';
	import {
		dosisAendern,
		mahlgradAendern,
		rezeptseite,
		tippProbieren
	} from '#lib/rezepte.remote.ts';
	import {
		aenderungssatz,
		mahlgradwirkung,
		nurDiesesSatz,
		ohneMahlgrad
	} from '#lib/rezeptsaetze.ts';
	import { mutigworte, wartesatz } from '#lib/mutigsaetze.ts';
	import { rezepteadresse } from '#lib/rezepteadresse.ts';
	import {
		aufDieMaschine,
		claudesTippAufDieMaschine,
		rezeptaenderungSchicken,
		rezepttheke
	} from '#lib/rezeptweg.svelte.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import type { Aenderungsergebnis, Rezeptseite, Rezepttafel } from '#lib/server/rezeptstand.ts';
	import { stehtworte, tippworte } from '#lib/tippsaetze.ts';
	import { verlaufsadresse } from '#lib/verlaufsadresse.ts';
	import Dosisfrage from './Dosisfrage.svelte';
	import GanzAnderes from './GanzAnderes.svelte';
	import Knopf from './Knopf.svelte';
	import Krone from './Krone.svelte';
	import Mahlgradfrage from './Mahlgradfrage.svelte';
	import Mahlgradkurve from './Mahlgradkurve.svelte';
	import Versionsangaben from './Versionsangaben.svelte';
	import VonClaude from './VonClaude.svelte';
	import Winkel from './Winkel.svelte';

	type Meldung = { text: string; rezeptversionId?: number };
	type Zustand = { status: 'ruht'; meldung?: Meldung } | { status: 'laeuft' };
	type Kopf = Rezepttafel['kopf'];
	type Muehle = NonNullable<Rezepttafel['muehle']>;
	type Tippangebot = NonNullable<Rezepttafel['tipp']>;
	type Entdecker = Extract<Rezepttafel['mutiges'], { art: 'vorschlag' }>['entdecker'];
	type Frage = { rezeptversionId: number; vorher: string } & (
		| { art: 'dosis' }
		| { art: 'mahlgrad'; muehle: Muehle; wirkung?: string }
	);

	let { geladen }: { geladen: Rezeptseite } = $props();

	const ZUERST = 5;

	const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
	const { theke } = rezepttheke();
	const frisch = untrack(() => {
		const { person, getraenk, bohne } = geladen;
		return frischHalten(
			rezeptseite({ kuerzel: person.kuerzel, getraenk, bohneId: bohne?.id }),
			geladen
		);
	});

	let ueberschrift: HTMLHeadingElement;
	let zustand = $state.raw<Zustand>({ status: 'ruht' });
	let frage = $state.raw<Frage>();
	let zeigtKurve = $state(false);
	let zeigtAeltere = $state(false);

	const seite = $derived(frisch.stand);
	const name = $derived(GETRAENKE[seite.getraenk]);
	const beugung = $derived(BEUGUNG[seite.getraenk]);
	const rezeptname = $derived({
		getraenk: seite.getraenk,
		bohne: seite.bohne?.name ?? '',
		istOffen: seite.bohne?.istOffen ?? false
	});
	const gesperrt = $derived(zustand.status === 'laeuft');
	const meldung = $derived(zustand.status === 'ruht' ? zustand.meldung : undefined);

	beiRueckkehr(() => void frisch.auffrischen());

	async function bohneWechseln(bohneId: number) {
		const { person, getraenk } = seite;
		await goto(rezepteadresse({ kuerzel: person.kuerzel, getraenk, bohneId }), { reset: false });
		await tick();
		document.getElementById('bohne')?.focus();
	}

	function dosisFragen({ id: rezeptversionId, dosis }: Kopf) {
		zustand = { status: 'ruht' };
		frage = { art: 'dosis', rezeptversionId, vorher: zahlen.format(dosis) };
	}

	function mahlgradFragen({ id: rezeptversionId, mahlgrad }: Kopf, muehle: Muehle) {
		zustand = { status: 'ruht' };
		const vorher = mahlgrad === null ? '' : zahlen.format(mahlgrad);
		const wirkung = mahlgradwirkung(muehle, rezeptname);
		frage = { art: 'mahlgrad', rezeptversionId, vorher, muehle, wirkung };
	}

	async function frageSchliessen() {
		frage = undefined;
		await fokusHalten();
	}

	async function fokusHalten() {
		await tick();
		if (frisch.istDa && document.activeElement === document.body) ueberschrift.focus();
	}

	async function senden(
		aufrufen: (wahl: Rezepttafel['wahl']) => Promise<Aenderungsergebnis>,
		neuer?: number
	) {
		const wahl = seite.tafel?.wahl;
		if (gesperrt || !wahl) return;
		const { kuerzel, getraenk } = wahl;
		zustand = { status: 'laeuft' };
		const antwort = await rezeptaenderungSchicken(() => aufrufen(wahl), {
			theke,
			frisch,
			aenderung:
				neuer === undefined
					? { art: 'rezept', kuerzel, getraenk }
					: { art: 'mahlgrad', kuerzel, getraenk, neuer }
		});
		if (!frisch.istDa) return;
		zustand = { status: 'ruht', meldung: antwort ? meldungZu(antwort) : { text: KEINE_ANTWORT } };
		if (antwort && antwort.ergebnis !== 'ausserhalb-der-grenzen') await frageSchliessen();
	}

	function probieren(tipp: Tippangebot) {
		const { kennung } = tipp;
		if (kennung === null) return;
		if (tipp.art === 'tipp' && tipp.tipp.von === 'claude') void claudesTippProbieren(kennung);
		else void senden((wahl) => tippProbieren({ ...wahl, kennung }));
	}

	async function claudesTippProbieren(kennung: string) {
		const wahl = seite.tafel?.wahl;
		if (gesperrt || !wahl) return;
		zustand = { status: 'laeuft' };
		const text = await claudesTippAufDieMaschine({ ...wahl, kennung }, { theke, frisch });
		if (!frisch.istDa) return;
		zustand = { status: 'ruht', meldung: text === undefined ? undefined : { text } };
		await fokusHalten();
	}

	function liegtSchonAufDerMaschine(tipp: Tippangebot): boolean {
		const liegende = seite.tafel?.liegende && theke.stand.dran?.rezeptversionId;
		return (
			tipp.art === 'tipp' && tipp.tipp.von === 'claude' && tipp.tipp.rezeptversionId === liegende
		);
	}

	function meldungZu(antwort: Aenderungsergebnis): Meldung {
		switch (antwort.ergebnis) {
			case 'ueberholt':
				return { text: UEBERHOLT };
			case 'gab-es-schon': {
				const { nummer, rezeptversionId } = antwort;
				return { text: `Version ${nummer}`, rezeptversionId };
			}
			default:
				return { text: aenderungssatz(antwort, rezeptname) };
		}
	}
</script>

{#if seite.bohnen.length > 1}
	<label>
		Bohne
		<select
			id="bohne"
			value={seite.bohne?.id}
			onchange={({ currentTarget }) => void bohneWechseln(Number(currentTarget.value))}
		>
			{#each seite.bohnen as { id, name: bohnenname, istOffen } (id)}
				<option value={id}>{bohnenname}{istOffen ? ', offen' : ''}</option>
			{/each}
		</select>
	</label>
{/if}
<article>
	<header>
		<div class="titel">
			<div class="name">
				{#if seite.tafel?.kopf.istBeste}<span class="krone"><Krone /></span>{/if}
				<h2
					tabindex="-1"
					{@attach (element: HTMLHeadingElement) => {
						ueberschrift = element;
					}}
				>
					{name}
				</h2>
			</div>
			{#if seite.bohne}
				{const { id: bohneId, name: bohnenname } = $derived(seite.bohne)}
				<p class="womit">
					{#if seite.bohnen.length === 1}<span>mit {bohnenname}</span>{/if}
					<a class="verlauf" href={verlaufsadresse({ kuerzel: seite.person.kuerzel, bohneId })}>
						Verlauf<Winkel />
					</a>
				</p>
			{/if}
			{#if seite.tafel && !seite.tafel.kopf.istBeste}
				<p>Neu zum Probieren, Version {seite.tafel.kopf.nummer}</p>
			{/if}
		</div>
		{#if seite.tafel}{@render werte(seite.tafel)}{/if}
	</header>

	{#if zeigtKurve && seite.tafel?.mahlgradverlauf}
		<Mahlgradkurve verlauf={seite.tafel.mahlgradverlauf} />
	{/if}
	{#if seite.tafel}
		{@render rezept(seite.tafel)}
	{:else}
		<p>Noch kein Rezept. Tipp {beugung.das} {name} einmal an, dann steht {beugung.es} hier.</p>
	{/if}
</article>

{#if frage}
	{const { rezeptversionId, vorher } = $derived(frage)}
	{#if frage.art === 'dosis'}
		<Dosisfrage
			{vorher}
			wirkung="Das Verhältnis bleibt, in die Tasse kommt entsprechend mehr oder weniger. {nurDiesesSatz(
				seite.getraenk
			)}"
			meldung={meldung?.text}
			{gesperrt}
			eintragen={(dosis) =>
				void senden((wahl) => dosisAendern({ ...wahl, rezeptversionId, dosis }))}
			onclose={() => void frageSchliessen()}
		/>
	{:else}
		{const { muehle, wirkung } = $derived(frage)}
		<Mahlgradfrage
			{vorher}
			{wirkung}
			meldung={meldung?.text}
			{gesperrt}
			eintragen={(mahlgrad) =>
				void senden(
					(wahl) => mahlgradAendern({ ...wahl, rezeptversionId, muehle, mahlgrad }),
					mahlgrad
				)}
			onclose={() => void frageSchliessen()}
		/>
	{/if}
{/if}

{#snippet rezept({ wahl, kopf, muehle, liegende, tipp, mutiges, versionen }: Rezepttafel)}
	<div class="knoepfe">
		<Knopf klein leise {gesperrt} onclick={() => dosisFragen(kopf)}>Dosis ändern</Knopf>
		{#if muehle}
			<Knopf klein leise {gesperrt} onclick={() => mahlgradFragen(kopf, muehle)}>
				Mahlgrad ändern
			</Knopf>
		{/if}
	</div>
	<div class="meldung" role="status">
		{#if meldung?.rezeptversionId !== undefined}
			<p>
				Das gab es schon: <a href="/rezepte/{meldung.rezeptversionId}">{meldung.text}</a>. Dort
				machst du sie zur besten.
			</p>
		{:else if meldung && !frage}
			<p>{meldung.text}</p>
		{/if}
	</div>
	{#if liegende}
		<div class="hinweis">
			<p>Auf der Maschine liegt noch Version {liegende.nummer}</p>
			{#if !liegende.shotLaeuft}
				<Knopf
					klein
					leise
					{gesperrt}
					onclick={() => void aufDieMaschine({ ...wahl, rezeptversionId: kopf.id }, theke)}
				>
					Version {kopf.nummer} auf die Maschine
				</Knopf>
			{/if}
		</div>
	{/if}
	{#if tipp}{@render tippzeile(tipp, kopf)}{/if}
	{#if mutiges?.art === 'vorschlag'}
		{@render mutigzeile(mutiges.entdecker, kopf)}
	{:else if mutiges?.art === 'frage'}
		<GanzAnderes getraenk={seite.getraenk} bohne={rezeptname.bohne} person={seite.person.name} />
	{/if}
	<ol>
		{#each zeigtAeltere ? versionen : versionen.slice(0, ZUERST) as angaben (angaben.id)}
			<li><a href="/rezepte/{angaben.id}"><Versionsangaben {angaben} /></a></li>
		{/each}
	</ol>
	{#if versionen.length > ZUERST}
		<div>
			<Knopf
				klein
				leise
				aufgeklappt={zeigtAeltere}
				onclick={() => {
					zeigtAeltere = !zeigtAeltere;
				}}
			>
				{zeigtAeltere ? 'Weniger zeigen' : 'Ältere zeigen'}
			</Knopf>
		</div>
	{/if}
{/snippet}

{#snippet tippzeile(tipp: Tippangebot, kopf: Kopf)}
	{const { titel, text } = $derived(
		tipp.art === 'steht' ? stehtworte(tipp.grund) : tippworte(tipp.tipp, kopf, seite.getraenk)
	)}
	<div class="hinweis">
		<p>
			<b>{titel}</b>{#if text}<br />{text}{/if}
		</p>
		{#if tipp.kennung !== null && !liegtSchonAufDerMaschine(tipp)}
			<Knopf klein leise {gesperrt} onclick={() => probieren(tipp)}>
				{tipp.art === 'steht' ? 'Weiter probieren' : 'Probieren'}
			</Knopf>
		{/if}
	</div>
{/snippet}

{#snippet mutigzeile(entdecker: Entdecker, kopf: Kopf)}
	{const { titel, werte: anders, text } = $derived(mutigworte(entdecker, kopf))}
	{const { kennung, wartet } = $derived(entdecker)}
	<div class="hinweis">
		<p>
			<b>{titel}</b><br />{anders}{#if text}<br />{text}{/if}
			{#if wartet}<br />{wartesatz(wartet)}{/if}
		</p>
		<Knopf
			klein
			leise
			gesperrt={gesperrt || wartet !== null}
			onclick={() => void claudesTippProbieren(kennung)}
		>
			Probieren
		</Knopf>
	</div>
{/snippet}

{#snippet werte({ kopf, mahlgradverlauf }: Rezepttafel)}
	{const { mahlgrad, dosis, ertrag, temperatur } = $derived(kopf)}
	{const genannter = $derived(mahlgrad === null ? '–' : zahlen.format(mahlgrad))}
	<dl>
		<div>
			<dt>Mahlgrad</dt>
			<dd>
				{#if mahlgradverlauf}
					<button
						type="button"
						aria-label="Mahlgrad {genannter}"
						aria-expanded={zeigtKurve}
						onclick={() => {
							zeigtKurve = !zeigtKurve;
						}}
					>
						<b>{genannter}</b>
						<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8.5l7 7 7-7" /></svg>
					</button>
				{:else}
					<b>{genannter}</b>
				{/if}
			</dd>
			{#if mahlgrad === null}
				<dd class="klein">
					{ohneMahlgrad(rezeptname)}
				</dd>
			{:else if kopf.mahlgradVonClaude}
				<dd><VonClaude /></dd>
			{/if}
		</div>
		<div>
			<dt>rein</dt>
			<dd><b>{zahlen.format(dosis)}</b> g</dd>
		</div>
		<div>
			<dt>raus</dt>
			<dd><b>{zahlen.format(ertrag)}</b> g</dd>
		</div>
		<div>
			<dt>heiß</dt>
			<dd><b>{zahlen.format(temperatur)}</b> °C</dd>
		</div>
	</dl>
{/snippet}

<style>
	label {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		font-weight: 800;
	}

	select {
		--pfeil: 0.5rem;
		flex: 1;
		min-width: 0;
		max-width: 26rem;
		min-height: 3rem;
		padding: 0 3rem 0 1.25rem;
		appearance: none;
		border: 0.1875rem solid var(--tinte);
		border-radius: 1.75rem;
		background:
			linear-gradient(45deg, #0000 50%, currentColor 50%) right calc(1.25rem + var(--pfeil))
				center / var(--pfeil) var(--pfeil) no-repeat,
			linear-gradient(-45deg, #0000 50%, currentColor 50%) right 1.25rem center / var(--pfeil)
				var(--pfeil) no-repeat,
			var(--tafel);
		color: var(--auf-tafel);
		font: inherit;
		text-overflow: ellipsis;
	}

	article {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.75rem;
		padding: clamp(1.25rem, 0.75rem + 1.6vw, 2rem);
		border-radius: 2.25rem;
		background: var(--tafel);
		color: var(--auf-tafel);

		& :global(:focus-visible) {
			outline-color: var(--auf-tafel);
		}
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: end;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
	}

	.titel {
		display: grid;
		gap: 0.25rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.name {
		display: flex;
		align-items: center;
		gap: 0.625rem;
	}

	.krone {
		width: 2.75rem;
	}

	h2 {
		margin: 0;
		font: 700 clamp(1.75rem, 1.3rem + 1.8vw, 2.75rem) / 1.05 var(--kopf);
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem clamp(1rem, 0.4rem + 2.4vw, 2rem);
		margin: 0;
	}

	dt {
		font-size: 0.875em;
	}

	dd {
		margin: 0;
		white-space: nowrap;

		& b {
			font-size: clamp(1.75rem, 1.3rem + 1.8vw, 3rem);
			font-weight: 800;
			line-height: 1;
			letter-spacing: -0.02em;
		}
	}

	button {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		margin: -0.5rem;
		padding: 0.5rem;
		border: 0;
		border-radius: 1rem;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		& svg {
			width: 1.125rem;
			fill: none;
			stroke: currentColor;
			stroke-width: 3.2;
			stroke-linecap: round;
			stroke-linejoin: round;
		}

		&[aria-expanded='true'] svg {
			rotate: 180deg;
		}
	}

	.womit {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 0.75rem;
	}

	.verlauf {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		min-height: 2.75rem;
		margin-block: -0.625rem;
		color: inherit;
		text-decoration: none;
	}

	.klein {
		max-width: 6.5rem;
		font-size: 0.8125em;
		white-space: normal;
	}

	.knoepfe,
	.hinweis {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.875rem 1rem;
		padding-bottom: 0.375rem;
	}

	.hinweis {
		justify-content: space-between;
		padding: 0.75rem 1rem;
		border-radius: 1.25rem;
		background: color-mix(in oklab, var(--tafel), var(--auf-tafel) 11%);

		& p {
			flex: 1 1 14rem;
			min-width: 0;
			text-wrap: balance;
		}
	}

	.meldung:empty {
		display: none;
	}

	.meldung p {
		width: fit-content;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	.meldung a {
		color: inherit;
	}

	ol {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li a {
		display: block;
		margin-inline: -0.75rem;
		padding: 0.625rem 0.75rem;
		border-radius: 1.5rem;
		color: inherit;
		text-decoration: none;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	li a:active {
		background: color-mix(in oklab, var(--tafel), var(--auf-tafel) 11%);
	}

	li a:focus-visible {
		outline-offset: -0.3125rem;
	}

	@media (width < 700px) {
		.knoepfe {
			gap: 0.5rem;

			& > :global(.knopf) {
				font-size: 1rem;
			}
		}
	}
</style>
