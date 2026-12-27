<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { tagesname, uhrzeit, zeitpunktAlsDatum } from '#lib/datum.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { GEZOGEN_ALS, heutigesGetraenk } from '#lib/getraenke.ts';
	import { KEINE_ANTWORT, UEBERHOLT } from '#lib/getraenkweg.svelte.ts';
	import { versionsseite, zurBestenMachen } from '#lib/rezepte.remote.ts';
	import {
		aenderungssatz,
		druckverlaufssatz,
		ergebnissatz,
		grundsatz,
		herkunftssatz,
		ohneMahlgrad,
		verhaeltnissatz,
		versionstitel
	} from '#lib/rezeptsaetze.ts';
	import { rezepteadresse } from '#lib/rezepteadresse.ts';
	import { rezeptaenderungSchicken, rezepttheke } from '#lib/rezeptweg.svelte.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import type { Versionsseite } from '#lib/server/rezeptstand.ts';
	import { druckplan } from '#lib/shot/druckplan.ts';
	import { vergleichsreihe } from '#lib/shot/messreihe.ts';
	import { gemesseneWerte } from '#lib/shot/wertetext.ts';
	import { verlaufsadresse } from '#lib/verlaufsadresse.ts';
	import Knopf from './Knopf.svelte';
	import Krone from './Krone.svelte';
	import Shotkurven from './Shotkurven.svelte';
	import VonClaude from './VonClaude.svelte';
	import Winkel from './Winkel.svelte';
	import Zurueck from './Zurueck.svelte';

	type Zustand = { status: 'ruht'; meldung?: string } | { status: 'laeuft' };

	let { geladen }: { geladen: Versionsseite } = $props();

	const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
	const { theke } = rezepttheke();
	const frisch = untrack(() => frischHalten(versionsseite(geladen.angaben.id), geladen));

	let ueberschrift: HTMLHeadingElement;
	let zustand = $state.raw<Zustand>({ status: 'ruht' });

	const seite = $derived(frisch.stand);
	const angaben = $derived(seite.angaben);
	const kuerzel = $derived(seite.person.kuerzel);
	const titel = $derived(`${GEZOGEN_ALS[seite.getraenk]}, Version ${angaben.nummer}`);
	const getraenk = $derived(heutigesGetraenk(seite.getraenk));
	const grund = $derived(grundsatz(angaben, seite.getraenk));
	const werte = $derived.by(() => {
		const { mahlgrad, dosis, ertrag, temperatur, angelegtAm, herkunft } = angaben;
		const eingestellter =
			mahlgrad === null ? `– (${ohneMahlgrad(seite.bohne)})` : zahlen.format(mahlgrad);
		return [
			`Mahlgrad ${eingestellter}`,
			`${zahlen.format(dosis)}\u00a0g rein`,
			`${zahlen.format(ertrag)}\u00a0g raus`,
			`${zahlen.format(temperatur)}\u00a0°C`,
			zeitpunktAlsDatum(angelegtAm),
			herkunftssatz(herkunft)
		]
			.filter(Boolean)
			.join(', ');
	});
	const kurven = $derived.by(() => {
		if (!seite.gezeichneter) return;
		const { kurve, zielmenge, druckverlauf, zeitpunkt, vergleich } = seite.gezeichneter;
		const reihe = vergleichsreihe(kurve, zielmenge);
		const verglichene = vergleich && vergleichsreihe(vergleich.kurve, vergleich.zielmenge);
		return (
			reihe && {
				wann: wann(zeitpunkt),
				reihe,
				zielmenge,
				plan: druckplan(druckverlauf),
				vergleich: verglichene ? { reihe: verglichene, wann: wann(vergleich.zeitpunkt) } : undefined
			}
		);
	});

	beiRueckkehr(() => void frisch.auffrischen());

	afterNavigate(({ from }) => {
		if (from) ueberschrift.focus({ preventScroll: true });
	});

	function wann(zeitpunkt: Date): string {
		return `${tagesname(zeitpunkt, seite.jetzt)}, ${uhrzeit(zeitpunkt)}`;
	}

	async function zurBesten() {
		zustand = { status: 'laeuft' };
		const antwort = await rezeptaenderungSchicken(() => zurBestenMachen(angaben.id), {
			theke,
			frisch,
			aenderung: { art: 'rezept', kuerzel, getraenk }
		});
		if (!frisch.istDa) return;
		const { name, istOffen } = seite.bohne;
		zustand = { status: 'ruht', meldung: meldungZu(antwort, { getraenk, bohne: name, istOffen }) };
		await tick();
		if (document.activeElement === document.body) ueberschrift.focus();
	}

	function meldungZu(
		antwort: Awaited<ReturnType<typeof zurBestenMachen>> | undefined,
		rezeptname: Parameters<typeof aenderungssatz>[1]
	): string {
		if (!antwort) return KEINE_ANTWORT;
		return antwort.ergebnis === 'ueberholt' ? UEBERHOLT : aenderungssatz(antwort, rezeptname);
	}
</script>

<svelte:head>
	<title>{titel}</title>
</svelte:head>

<div class="seite">
	<Zurueck href={rezepteadresse({ kuerzel, getraenk, bohneId: seite.bohne.id })}>
		Meine Rezepte
	</Zurueck>
	<article>
		<header>
			<h1
				tabindex="-1"
				{@attach (element: HTMLHeadingElement) => {
					ueberschrift = element;
				}}
			>
				{titel}
			</h1>
			<p>{seite.person.name}, mit {seite.bohne.name}</p>
			{#if seite.wirdAngeboten && angaben.istBeste}
				<p class="beste">
					<span class="krone"><Krone /></span>
					Die beste
				</p>
			{/if}
		</header>
		<section>
			<h2>{versionstitel(angaben)}</h2>
			<p>{werte}</p>
			<p>Verhältnis {verhaeltnissatz(angaben.verhaeltnis)}</p>
			{#if grund}<p>{grund}</p>{/if}
			{#if angaben.ergebnis !== 'start'}
				<p class="ergebnis">{ergebnissatz(angaben.ergebnis)}</p>
			{/if}
			{#if angaben.ergebnisVonClaude}<p><VonClaude /></p>{/if}
		</section>
		{#if seite.wirdAngeboten && !angaben.istBeste}
			<div class="knopf">
				<Knopf klein gesperrt={zustand.status === 'laeuft'} onclick={() => void zurBesten()}>
					Zur besten machen
				</Knopf>
			</div>
		{/if}
		<div class="meldung" role="status">
			{#if zustand.status === 'ruht' && zustand.meldung}<p>{zustand.meldung}</p>{/if}
		</div>
		<section>
			<h2>Geplanter Druck</h2>
			<p>{druckverlaufssatz(angaben.druckverlauf)}</p>
		</section>
		{#if kurven}
			{const { wann: vom, ...gezeichnete } = $derived(kurven)}
			<section>
				<h2>Kurven</h2>
				<p>{vom}</p>
				<Shotkurven {...gezeichnete} />
			</section>
		{/if}
		{#if seite.shots.length > 0}
			<section>
				<h2>Shots</h2>
				<ul>
					{#each seite.shots as shot (shot.id)}
						<li>
							<a href={verlaufsadresse({ kuerzel, bohneId: seite.bohne.id, shotId: shot.id })}>
								<span class="shot">
									<b>{wann(shot.zeitpunkt)}</b>
									<span>{gemesseneWerte(shot) ?? 'ohne Werte'}</span>
								</span>
								<Winkel />
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</article>
</div>

<style>
	.seite {
		display: grid;
		grid-template-columns: minmax(0, 64rem);
		align-content: start;
		justify-content: center;
		gap: 0.75rem;
		min-width: 0;
		padding: 0.75rem var(--rand) 3rem;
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
		display: grid;
		gap: 0.375rem;
		min-width: 0;
		overflow-wrap: anywhere;
	}

	h1 {
		font-size: clamp(1.75rem, 1.3rem + 1.8vw, 2.75rem);
	}

	h2 {
		margin: 0;
		font: 700 clamp(1.375rem, 1.2rem + 0.8vw, 1.75rem) / 1.1 var(--kopf);
	}

	section {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 0.5rem;
	}

	.beste {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.krone {
		width: 2rem;
	}

	.ergebnis {
		font-weight: 800;
	}

	.knopf {
		padding-bottom: 0.375rem;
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

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	li a {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3rem;
		color: inherit;
		text-decoration: none;

		touch-action: manipulation;
	}

	.shot {
		display: flex;
		flex: 1;
		flex-wrap: wrap;
		gap: 0 0.75rem;
	}
</style>
