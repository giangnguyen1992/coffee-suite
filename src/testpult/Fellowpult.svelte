<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import type { AktivesProfil } from '#lib/server/maschine/index.ts';
	import type { Profilereignis, Schalter, Steuerungsbefehl } from '../simulierte-fellow/steuerung';
	import { appFragen, fellowstand, fellowSteuern } from './testpult.remote';

	type Frage =
		| { status: 'fragt' }
		| { status: 'beantwortet'; text: string; sekunden: number }
		| { status: 'gescheitert' };

	const NACHLESEN_MS = 4000;

	const SCHALTER: { schalter: Schalter; name: string }[] = [
		{ schalter: 'nicht-erreichbar', name: 'Nicht erreichbar' },
		{ schalter: 'login-ungueltig', name: 'Login ungültig' },
		{ schalter: 'synced-bleibt-false', name: 'Bleibt unsynchron' }
	];

	const zahl = new Intl.NumberFormat('de', { maximumFractionDigits: 2 });

	const anfrage = fellowstand();

	let nachlesen: ReturnType<typeof setTimeout> | undefined;
	let gewaehlteId = $state<string>();
	let frage = $state<Frage>();
	let sucht = $state(false);

	const stand = $derived(anfrage.error ? undefined : anfrage.current);
	const profile = $derived(stand?.status === 'da' ? stand.profile : []);
	const gewaehltes = $derived(profile.find(({ id }) => id === gewaehlteId) ?? profile[0]);
	const aktives = $derived(profile.find(({ aktiv }) => aktiv));

	onDestroy(() => clearTimeout(nachlesen));

	async function mitFokus(arbeit: () => Promise<unknown>) {
		const ueberschrift = document.getElementById('fellow');
		const hatteFokus = ueberschrift?.parentElement?.contains(document.activeElement);
		await arbeit().catch(() => undefined);
		await tick();
		if (hatteFokus && document.activeElement === document.body) ueberschrift?.focus();
	}

	const auffrischen = () => mitFokus(() => anfrage.refresh());

	async function nochmal() {
		sucht = true;
		await auffrischen();
		sucht = false;
	}

	async function steuern(befehl: Steuerungsbefehl) {
		clearTimeout(nachlesen);
		nachlesen = setTimeout(() => void auffrischen(), NACHLESEN_MS);
		await mitFokus(() => fellowSteuern(befehl));
	}

	function ausloesen(ereignis: Profilereignis) {
		if (gewaehltes) void steuern({ ereignis, profilId: gewaehltes.id });
	}

	async function fragen() {
		frage = { status: 'fragt' };
		try {
			const { profil, sekunden } = await appFragen();
			frage = { status: 'beantwortet', text: inWorten(profil), sekunden };
		} catch {
			frage = { status: 'gescheitert' };
		}
		await auffrischen();
	}

	function inWorten(profil: AktivesProfil): string {
		switch (profil.ergebnis) {
			case 'eigenes':
				return `Aktiv: ${profil.name}`;
			case 'fremdes':
				return `Aktiv, aber fremd: ${profil.name ?? 'ein Profil ohne Namen'}`;
			case 'nicht-erreichbar':
				return 'Maschine nicht erreichbar';
			case 'login-ungueltig':
				return 'Fellow-Login gilt nicht mehr';
			case 'keine-fellow':
				return 'Die App spricht mit keiner Fellow';
			default:
				return profil satisfies never;
		}
	}
</script>

<section aria-labelledby="fellow">
	<h2 id="fellow" tabindex="-1">Fellow</h2>

	{#if stand?.status === 'da'}
		<p>Die simulierte Fellow macht hier, was die echte nur selten macht.</p>

		<div class="reihe">
			{#each SCHALTER as { schalter, name } (schalter)}
				<button
					class="schalter"
					type="button"
					role="switch"
					aria-checked={stand.schalter[schalter]}
					onclick={() => steuern({ schalter, an: !stand.schalter[schalter] })}
				>
					{name}<span aria-hidden="true">: {stand.schalter[schalter] ? 'An' : 'Aus'}</span>
				</button>
			{/each}
		</div>
		<div class="reihe">
			<Knopf onclick={() => steuern({ ereignis: 'token-ablaufen' })}>Token ablaufen lassen</Knopf>
		</div>

		<div class="auswahl">
			<label for="fellow-profil">Fellow-Profil</label>
			<select
				id="fellow-profil"
				bind:value={() => gewaehltes?.id, (id: string | undefined) => (gewaehlteId = id)}
			>
				{#each profile as { id, name, notizen } (id)}
					<option value={id}>{notizen ? `${name} (${notizen})` : name}</option>
				{/each}
			</select>
		</div>
		<div class="reihe">
			<Knopf gesperrt={!gewaehltes} onclick={() => ausloesen('am-display-waehlen')}>
				Am Display wählen
			</Knopf>
			<Knopf gesperrt={!gewaehltes?.aenderbar} onclick={() => ausloesen('fellow-app-aendern')}>
				In der Fellow-App ändern
			</Knopf>
			<Knopf gesperrt={!gewaehltes?.aenderbar} onclick={() => ausloesen('fellow-app-loeschen')}>
				In der Fellow-App löschen
			</Knopf>
		</div>

		<div class="stand">
			<h3>Das hat die simulierte Fellow</h3>
			<dl>
				<div>
					<dt>Aktiv</dt>
					<dd>{aktives?.name ?? '–'}</dd>
				</div>
				{#if gewaehltes}
					<div>
						<dt>In der Auswahl</dt>
						<dd>{gewaehltes.name}</dd>
					</div>
					<div>
						<dt>Dosis</dt>
						<dd>{zahl.format(gewaehltes.dosis)} g</dd>
					</div>
					<div>
						<dt>Synchron</dt>
						<dd>
							{gewaehltes.synced === undefined ? 'Keine Angabe' : gewaehltes.synced ? 'Ja' : 'Nein'}
						</dd>
					</div>
				{/if}
			</dl>
		</div>

		<div class="stand">
			<h3>Das sieht die App</h3>
			<p class="antwort" role="status">
				{#if frage === undefined}
					Noch nicht gefragt
				{:else if frage.status === 'fragt'}
					Die App fragt …
				{:else if frage.status === 'beantwortet'}
					{frage.text}
					<span class="dauer">nach {zahl.format(frage.sekunden)} s</span>
				{:else}
					Die App konnte nicht fragen. Stehen FELLOW_EMAIL und FELLOW_PASSWORT in der .env?
				{/if}
			</p>
		</div>
		<div class="reihe">
			<Knopf gesperrt={frage?.status === 'fragt'} onclick={fragen}>App fragen</Knopf>
		</div>
	{:else if stand?.status === 'host-fehlt'}
		<p>FELLOW_HOST fehlt. Trag sie in die .env ein und starte pnpm dev neu.</p>
	{:else if sucht || (!stand && !anfrage.error)}
		<p role="status">Sucht die simulierte Fellow …</p>
	{:else}
		<p role="status">Es läuft keine simulierte Fellow. Starte sie mit pnpm fellow.</p>
		<div class="reihe"><Knopf onclick={nochmal}>Nochmal</Knopf></div>
	{/if}
</section>

<style>
	section {
		display: grid;
		gap: 1rem;
		min-width: 0;
	}

	h2 {
		margin: 0;
		font: 700 var(--groesse-knopf) / 1.1 var(--kopf);
	}

	h3 {
		margin: 0;
		font: 700 1.125rem var(--text);
	}

	.reihe {
		display: flex;
		flex-wrap: wrap;
		gap: 1.25rem 1rem;
		margin-bottom: 0.5rem;
	}

	.schalter,
	select {
		max-width: 100%;
		min-height: 3rem;
		padding: 0 1.25rem;
		border: 0.1875rem solid currentColor;
		border-radius: 3rem;
		font: 700 1.125rem var(--text);
	}

	.schalter {
		background: none;
		color: inherit;
		cursor: pointer;
	}

	[aria-checked='true'] {
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	.auswahl {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 0.5rem;
	}

	select {
		background: var(--tafel);
		color: var(--auf-tafel);
	}

	select:focus-visible {
		outline: 0.3125rem solid var(--tinte);
		outline-offset: 0.25rem;
	}

	.stand {
		display: grid;
		gap: 1rem;
		padding: 1.25rem 1.5rem;
		border-radius: 1.875rem;
		background: var(--tafel);
		color: var(--auf-tafel);
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 2.5rem;
		margin: 0;
	}

	dd,
	.antwort {
		margin: 0;
		font: 700 var(--groesse-knopf) / 1.1 var(--kopf);
		overflow-wrap: anywhere;
	}

	.dauer {
		font-weight: 500;
	}
</style>
