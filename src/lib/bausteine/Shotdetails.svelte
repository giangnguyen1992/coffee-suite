<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { tagesname, uhrzeit } from '#lib/datum.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import { GEZOGEN_ALS } from '#lib/getraenke.ts';
	import { KEINE_ANTWORT, nachfrageadresse } from '#lib/getraenkweg.svelte.ts';
	import type { Korrektur, Person } from '#lib/server/rezeptbuch/index.ts';
	import type { Shotdetails } from '#lib/server/verlaufsstand.ts';
	import { druckplan } from '#lib/shot/druckplan.ts';
	import { vergleichsreihe } from '#lib/shot/messreihe.ts';
	import { mitFolgensatz } from '#lib/shotaenderung.ts';
	import { auffaelligsatz } from '#lib/tippsaetze.ts';
	import { shotAendern, shotdetails } from '#lib/verlauf.remote.ts';
	import { quelleAus, verlaufsadresse } from '#lib/verlaufsadresse.ts';
	import Knopf from './Knopf.svelte';
	import Shotkurven from './Shotkurven.svelte';
	import { verlaufHolen } from './Verlaufsliste.svelte';
	import Werteformular, { type Formularwerte } from './Werteformular.svelte';
	import VonClaude from './VonClaude.svelte';
	import Winkel from './Winkel.svelte';
	import Zurueck from './Zurueck.svelte';

	type Props = {
		geladen: Shotdetails;
		personen: Pick<Person, 'kuerzel' | 'name'>[];
		bohneId: number | undefined;
	};
	type Zustand = ({ status: 'offen'; meldung?: string } | { status: 'laeuft' }) & {
		formular?: Formularwerte;
	};

	let { geladen, personen, bohneId }: Props = $props();

	const zahl = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
	const verlauf = verlaufHolen();
	const frisch = untrack(() => frischHalten(shotdetails(geladen.id), geladen));

	let ueberschrift: HTMLHeadingElement;
	let knoepfe: HTMLElement | undefined;
	let zustand = $state.raw<Zustand>({ status: 'offen' });

	const shot = $derived(frisch.stand);
	const titel = $derived(
		[
			GEZOGEN_ALS[shot.gezogenAls],
			personen.find(({ kuerzel }) => kuerzel === shot.kuerzel)?.name
		].join(', ')
	);
	const marke = $derived(
		shot.verunglueckt ? 'Verunglückt' : shot.auffaellig && auffaelligsatz(shot.auffaellig)
	);
	const laeuft = $derived(zustand.status === 'laeuft');
	const kuerzel = $derived(page.url.searchParams.get('person') ?? undefined);
	const von = $derived(quelleAus(page.url.searchParams));
	const reihe = $derived(shot.kurve && vergleichsreihe(shot.kurve, shot.zielmenge));
	const vergleich = $derived.by(() => {
		if (!shot.vergleich) return;
		const { kurve, zielmenge, zeitpunkt } = shot.vergleich;
		const verglichene = vergleichsreihe(kurve, zielmenge);
		if (!verglichene) return;
		const tag = tagesname(zeitpunkt, shot.jetzt).replace(/^(Heute|Gestern)$/, (wort) =>
			wort.toLowerCase()
		);
		return { reihe: verglichene, wann: `${tag} ${uhrzeit(zeitpunkt)}` };
	});

	afterNavigate(({ from }) => {
		if (from) ueberschrift.focus({ preventScroll: true });
	});

	function werteAendern() {
		const { ertrag, laufzeit, sekundenDisplay, mahlgrad, kurve } = shot;
		const formular = { ertrag, laufzeit, sekundenDisplay, mahlgrad, hatKurve: kurve !== null };
		zustand = { status: 'offen', formular };
	}

	async function formularSchliessen() {
		zustand = { status: 'offen' };
		await fokusHalten();
	}

	async function schicken(
		aenderung: Korrektur & { keinShot?: boolean; verunglueckt?: boolean },
		geschafft: string
	) {
		if (laeuft) return;
		const { formular } = zustand;
		zustand = { status: 'laeuft', formular };
		const { frisch: liste } = verlauf;
		try {
			const folgen = await liste.mitFrischemStand(() =>
				frisch.mitFrischemStand(() =>
					shotAendern({ id: shot.id, ...aenderung }).updates(frisch.anfrage, liste.anfrage)
				)
			);
			zustand = { status: 'offen', meldung: mitFolgensatz(geschafft, folgen) };
		} catch (fehler) {
			if (!frisch.istDa) return;
			await neuLadenWennGesperrt(fehler);
			zustand = { status: 'offen', formular, meldung: KEINE_ANTWORT };
		}
		await fokusHalten();
	}

	function speichern(geaenderte: Korrektur) {
		if (Object.keys(geaenderte).length === 0) void formularSchliessen();
		else void schicken(geaenderte, 'Gespeichert.');
	}

	async function fokusHalten() {
		await tick();
		if (!frisch.istDa || document.activeElement !== document.body) return;
		(knoepfe?.querySelector('button') ?? ueberschrift).focus();
	}
</script>

<svelte:head>
	<title>{titel}</title>
</svelte:head>

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState === 'visible') void frisch.auffrischen();
	}}
/>

<div class="zurueck">
	<Zurueck href={verlaufsadresse({ von, kuerzel, bohneId })}>Verlauf</Zurueck>
</div>
<article>
	<header>
		<div>
			<h2
				tabindex="-1"
				{@attach (element: HTMLHeadingElement) => {
					ueberschrift = element;
				}}
			>
				{titel}
			</h2>
			<p>{tagesname(shot.zeitpunkt, shot.jetzt)}, {uhrzeit(shot.zeitpunkt)} mit {shot.bohne}</p>
			{#if shot.weggefalleneVersion}
				{const { rezeptversionId, nummer } = $derived(shot.weggefalleneVersion)}
				<p>
					<a href="/rezepte/{rezeptversionId}">Rezept von damals, Version {nummer}<Winkel /></a>
				</p>
			{/if}
			{#if shot.vonClaude}<p><VonClaude /></p>{/if}
			{#if shot.keinShot}<p class="marke">Herausgenommen</p>{/if}
			{#if marke}<p class="marke">{marke}</p>{/if}
		</div>
		{#if !zustand.formular}{@render werte()}{/if}
	</header>

	{#if zustand.formular}
		<Werteformular
			werte={zustand.formular}
			{laeuft}
			{speichern}
			abbrechen={() => void formularSchliessen()}
		/>
	{:else}
		<div
			class="knoepfe"
			{@attach (element: HTMLElement) => {
				knoepfe = element;
			}}
		>
			{#if shot.keinShot}
				<Knopf
					klein
					leise
					gesperrt={laeuft}
					onclick={() => void schicken({ keinShot: false }, 'Wieder da.')}
				>
					Zurückholen
				</Knopf>
			{:else}
				<Knopf klein leise gesperrt={laeuft} onclick={werteAendern}>Werte ändern</Knopf>
				<Knopf
					klein
					leise
					gesperrt={laeuft}
					onclick={() => void schicken({ keinShot: true }, 'Herausgenommen.')}
				>
					War kein Shot
				</Knopf>
				{#if shot.verunglueckt}
					<Knopf
						klein
						leise
						gesperrt={laeuft}
						onclick={() => void schicken({ verunglueckt: false }, 'Nicht mehr verunglückt.')}
					>
						Doch nicht verunglückt
					</Knopf>
					{#if shot.kannNochmal}
						<Knopf sanft klein href={nachfrageadresse(shot.kuerzel, shot.id)}>Nochmal</Knopf>
					{/if}
				{:else}
					<Knopf
						klein
						leise
						gesperrt={laeuft}
						onclick={() => void schicken({ verunglueckt: true }, 'Als verunglückt markiert.')}
					>
						War verunglückt
					</Knopf>
				{/if}
			{/if}
		</div>
	{/if}
	<div class="meldung" role="status">
		{#if zustand.status === 'offen' && zustand.meldung}<p>{zustand.meldung}</p>{/if}
	</div>

	{#if reihe}
		<Shotkurven
			{reihe}
			{vergleich}
			zielmenge={shot.zielmenge}
			plan={druckplan(shot.druckverlauf)}
		/>
	{:else}
		<p>
			{shot.kurve
				? 'In dieser Kurve finde ich keinen Shot.'
				: 'Zu diesem Shot gibt es keine Kurve.'}
		</p>
	{/if}
	{#if shot.kurve}
		<a class="laden" href="/verlauf/{shot.id}/kurve">Kurve herunterladen</a>
	{/if}
</article>

{#snippet werte()}
	<dl>
		{#if shot.ertrag !== null}{@render wert('Tasse', shot.ertrag, 'g')}{/if}
		{#if shot.laufzeit !== null}
			{@render wert('Zeit', shot.laufzeit, 's', shot.sekundenDisplay)}
		{:else if shot.sekundenDisplay !== null}
			{@render wert('Zeit', shot.sekundenDisplay, 's am Display')}
		{:else if shot.ertrag === null}
			<div>
				<dt>Tasse und Zeit</dt>
				<dd class="ohne">ohne Werte</dd>
			</div>
		{/if}
		{@render wert('Mahlgrad', shot.mahlgrad)}
	</dl>
{/snippet}

{#snippet wert(name: string, gross: number, einheit = '', amDisplay: number | null = null)}
	<div>
		<dt>{name}</dt>
		<dd><b>{zahl.format(gross)}</b> {einheit}</dd>
		{#if amDisplay !== null}<dd class="klein">{zahl.format(amDisplay)} s am Display</dd>{/if}
	</div>
{/snippet}

<style>
	.zurueck {
		display: flex;
		margin-bottom: 0.75rem;
	}

	article {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.125rem;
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
		justify-content: space-between;
		gap: 0.75rem 1.5rem;

		& > div {
			display: grid;
			align-content: start;
			gap: 0.375rem;
			min-width: 0;
		}
	}

	h2 {
		margin: 0;
		font: 700 clamp(1.625rem, 1.2rem + 1.4vw, 2.25rem) / 1.05 var(--kopf);
		overflow-wrap: anywhere;
	}

	header p {
		font-size: clamp(1rem, 0.9rem + 0.3vw, 1.1875rem);
	}

	a {
		color: inherit;
	}

	header a,
	.laden {
		display: inline-flex;
		align-items: center;
		min-height: 2.75rem;
	}

	header a {
		margin-block: -0.625rem;
		text-decoration: none;
	}

	.laden {
		justify-self: start;
	}

	.marke {
		font-weight: 800;
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem 1.75rem;
		margin: 0;
	}

	dt {
		font-size: 0.875em;
	}

	dd {
		margin: 0;

		& b {
			font-size: clamp(2rem, 1.5rem + 1.6vw, 2.75rem);
			font-weight: 800;
			line-height: 1;
			letter-spacing: -0.02em;
		}
	}

	.klein {
		font-size: 0.8125em;
	}

	.ohne {
		font-weight: 800;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		gap: 1.125rem 1rem;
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

	@media (width >= 1000px) {
		.zurueck {
			display: none;
		}
	}
</style>
