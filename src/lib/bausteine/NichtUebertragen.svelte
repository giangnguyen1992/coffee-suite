<script lang="ts">
	import { page } from '$app/state';
	import type { Figur } from '#lib/figuren.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import {
		getraenkweg,
		KEINE_ANTWORT,
		MELDUNGEN,
		UEBERHOLT,
		zumStart,
		type Thekenstand
	} from '#lib/getraenkweg.svelte.ts';
	import { notzettel } from '#lib/notzettel.svelte.ts';
	import type {
		AufDerMaschine,
		Dran,
		Verzichtsergebnis,
		Weiterergebnis
	} from '#lib/server/theke/index.ts';
	import { nachreichen } from '#lib/shot/nachreichen.svelte.ts';
	import { ohneAufzeichnung, ohneUebertragen } from '#lib/theke.remote.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import Heldenbuehne from './Heldenbuehne.svelte';
	import Knopf from './Knopf.svelte';

	type Props = {
		figur: Figur;
		dran: Dran;
		theke: Thekenstand;
		shotLaeuft: boolean;
		nochmal: () => void;
	};
	type Ergebnis = Weiterergebnis | Verzichtsergebnis | { ergebnis: 'keine-antwort' };
	type Stand = { status: 'ruht'; letztes?: Ergebnis } | { status: 'laeuft' };

	let { figur, dran, theke, shotLaeuft, nochmal }: Props = $props();

	const waage = waageHolen();

	let stand = $state.raw<Stand>({ status: 'ruht' });

	const weg = $derived(getraenkweg.stand);
	const liegt = $derived(dran.aufDerMaschine);
	const loginIstUngueltig = $derived(dran.uebertragung === 'login-ungueltig');
	const weiterZuerst = $derived(loginIstUngueltig && liegt.art === 'rezept');
	const gesperrt = $derived(stand.status === 'laeuft' || weg.status === 'laeuft');
	const meldung = $derived.by(() => {
		if (weg.status === 'laeuft') return 'Rezept hüpft auf die Maschine …';
		if (shotLaeuft) return 'Shot läuft';
		if (stand.status === 'laeuft') return;
		if (stand.letztes) return meldungZu(stand.letztes);
		if (weg.status === 'ruht' && weg.meldung && !weg.nurBeimShot) return weg.meldung;
		return theke.istFrisch ? undefined : KEINE_ANTWORT;
	});

	function meldungZu({ ergebnis }: Ergebnis): string | undefined {
		switch (ergebnis) {
			case 'ueberholt':
				return UEBERHOLT;
			case 'keine-offene-packung':
			case 'keine-antwort':
				return MELDUNGEN[ergebnis];
			case 'weiter':
			case 'beendet':
			case 'shot-laeuft':
				return;
			default:
				return ergebnis satisfies never;
		}
	}

	function warumNicht(liegendes: Exclude<AufDerMaschine, { art: 'rezept' }>): string {
		switch (liegendes.art) {
			case 'andere-bohne':
				return `In „${liegendes.profil}“ steckt noch ${liegendes.bohne}.`;
			case 'nichts-sicheres':
				return 'Dein Rezept liegt nicht sicher auf der Maschine.';
			default:
				return liegendes satisfies never;
		}
	}

	function nochmalAntippen() {
		stand = { status: 'ruht' };
		waage.getraenkAngetippt();
		nochmal();
	}

	async function weitermachen(rezeptversionId: number) {
		const bestellungId = dran.id;
		waage.getraenkAngetippt();
		await senden(() => ohneUebertragen({ bestellungId, rezeptversionId }));
	}

	async function verzichten() {
		const adresse = page.url.href;
		const bestellungId = dran.id;
		const { ergebnis } = await senden(() => ohneAufzeichnung({ bestellungId }));
		if (ergebnis === 'beendet' && page.url.href === adresse) await zumStart();
	}

	async function senden(aufrufen: () => Promise<Ergebnis>): Promise<Ergebnis> {
		getraenkweg.verlassen();
		stand = { status: 'laeuft' };
		const letztes = await abschicken(aufrufen);
		stand = { status: 'ruht', letztes };
		return letztes;
	}

	async function abschicken(aufrufen: () => Promise<Ergebnis>): Promise<Ergebnis> {
		const { kuerzel, getraenk } = dran;
		if (!(await nachreichen.alle())) return { ergebnis: 'keine-antwort' };
		try {
			const aenderung = { art: 'ohne-uebertragen', kuerzel, getraenk } as const;
			return await notzettel.schicken(theke, aufrufen, aenderung);
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
			return { ergebnis: 'keine-antwort' };
		}
	}
</script>

<Heldenbuehne {figur} stimmung={weg.status === 'laeuft' ? 'laeuft' : 'pech'} {dran}>
	<h1 tabindex="-1">
		{loginIstUngueltig ? 'Fellow-Login gilt nicht mehr' : 'Maschine nicht erreichbar'}
	</h1>
	<div class="lage">
		{#if loginIstUngueltig}<p>Giang muss es erneuern.</p>{/if}
		{#if liegt.art === 'rezept'}
			<p>Am Display liegt in „{liegt.profil}“ noch Version {liegt.nummer}.</p>
		{:else}
			<p>{warumNicht(liegt)}</p>
			<p>Du kannst am Display ein anderes Profil nehmen, dann zeichne ich nichts auf.</p>
		{/if}
	</div>
	{#snippet band()}
		<div class="band">
			{#if !shotLaeuft}
				<div class="knoepfe">
					{#if !weiterZuerst}{@render nochmalKnopf()}{/if}
					{#if liegt.art === 'rezept'}
						<Knopf
							leise={!weiterZuerst}
							{gesperrt}
							onclick={() => void weitermachen(liegt.rezeptversionId)}
						>
							Ohne Übertragen weiter
						</Knopf>
					{:else}
						<Knopf leise {gesperrt} onclick={() => void verzichten()}>
							Kaffee ohne Aufzeichnung
						</Knopf>
					{/if}
					{#if weiterZuerst}{@render nochmalKnopf()}{/if}
				</div>
			{/if}
			<p role="status">{meldung}</p>
		</div>
	{/snippet}
</Heldenbuehne>

{#snippet nochmalKnopf()}
	<Knopf leise={weiterZuerst} {gesperrt} onclick={nochmalAntippen}>Nochmal</Knopf>
{/snippet}

<style>
	.lage {
		display: grid;
		gap: 0.75rem;
		margin-top: 1.25rem;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}

	.band,
	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem 1rem;
	}

	.band {
		column-gap: 2rem;
		padding-top: clamp(2.25rem, 1.5rem + 3.2vw, 5rem);
		text-wrap: balance;
	}

	.knoepfe {
		margin-bottom: 0.5rem;
	}
</style>
