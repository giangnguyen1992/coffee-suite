<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { goto } from '$app/navigation';
	import { navigating } from '$app/state';
	import { loeschen, packungSpeichern, speichern } from '#lib/bohnenkatalog.remote.ts';
	import { AUFBEREITUNGEN } from '#lib/einfaerbung.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import { landname } from '#lib/laender.ts';
	import { PASTELLFARBEN } from '#lib/pastellfarben.ts';
	import type { Bohne, Gefundene } from '#lib/server/bohnenkatalog/index.ts';
	import Knopf from './Knopf.svelte';
	import Laenderwahl from './Laenderwahl.svelte';
	import Roestgrad, { ROESTGRADE } from './Roestgrad.svelte';
	import Rueckfrage from './Rueckfrage.svelte';
	import Zurueck from './Zurueck.svelte';

	type Stand = { status: 'offen'; meldung?: string } | { status: 'laeuft' } | { status: 'unklar' };
	type Textfeld =
		| 'name'
		| 'roesterei'
		| 'region'
		| 'varietaet'
		| 'anbauhoehe'
		| 'aufbereitung'
		| 'arabicaAnteil'
		| 'geschmackswoerter'
		| 'shoplink';
	type Frage = { art: 'doppelt'; bohnen: Gefundene[] } | { art: 'loeschen' };

	const KEINE_ANTWORT = 'Keine Antwort. Versuch es noch einmal.';
	const GIBT_ES_NICHT = 'Diese Bohne gibt es nicht mehr.';
	const HAT_SHOTS = 'Zu dieser Bohne ist schon ein Shot gespeichert, deshalb bleibt sie im Regal.';
	const ZUSTAND = { offen: 'offen', 'im-schrank': 'im Schrank', getrunken: 'schon getrunken' };

	let { vorhandene }: { vorhandene?: Bohne & { id: number } } = $props();

	const uid = $props.id();
	const formular = speichern.for(uid);
	const { angaben, bohneId, roestdatum, trotzdem } = formular.fields;

	let ueberschrift: HTMLHeadingElement;
	let herkunft = $state.raw(untrack(() => vorhandene?.herkunft ?? []));
	let shotKamDazwischen = $state(false);
	let stand = $state.raw<Stand>({ status: 'offen' });
	let frage = $state.raw<Frage>();

	const laeuft = $derived(stand.status === 'laeuft');
	const hatShots = $derived(vorhandene?.hatShots || shotKamDazwischen);
	const robusta = $derived.by(() => {
		const arabica = String(angaben.arabicaAnteil.value() ?? vorhandene?.arabicaAnteil ?? '').trim();
		return /^\d+$/.test(arabica) && Number(arabica) <= 100 ? 100 - Number(arabica) : null;
	});

	async function insRegal(ziel: string, replace = false) {
		if (ueberschrift.isConnected && !navigating.to) await goto(ziel, { replace });
	}

	async function versuchen(handlung: () => Promise<string | undefined>, wiederholbar: boolean) {
		if (laeuft) return;
		stand = { status: 'laeuft' };
		try {
			stand = { status: 'offen', meldung: await handlung() };
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
			stand = wiederholbar ? { status: 'offen', meldung: KEINE_ANTWORT } : { status: 'unklar' };
		}
	}

	type Einreichung = Parameters<Parameters<typeof formular.enhance>[0]>[0];

	function einreichen(einreichung: Einreichung) {
		const istWiederholbar = !frage || vorhandene !== undefined;
		return versuchen(async () => {
			if (!(await einreichung.submit().updates())) {
				await tick();
				einreichung.element
					.querySelector<HTMLElement>('[aria-invalid="true"]:not([type="hidden"])')
					?.focus();
				return;
			}
			const { result } = einreichung;
			switch (result?.ergebnis) {
				case undefined:
					return KEINE_ANTWORT;
				case 'gibt-es-nicht':
					return GIBT_ES_NICHT;
				case 'gespeichert':
					return void (await insRegal(`/bohnen#bohne-${result.bohneId}`));
				case 'gibt-es-schon':
					frage = { art: 'doppelt', bohnen: result.bohnen };
					return;
				default:
					return result satisfies never;
			}
		}, istWiederholbar);
	}

	const packungDazulegen = (id: number) =>
		versuchen(async () => {
			const urteil = await packungSpeichern({
				bohneId: id,
				roestdatum: roestdatum.value() || undefined
			});
			switch (urteil) {
				case 'gibt-es-nicht':
					return GIBT_ES_NICHT;
				case 'gespeichert':
					return void (await insRegal(`/bohnen#bohne-${id}`));
				default:
					return urteil satisfies never;
			}
		}, false);

	const bohneLoeschen = (id: number) =>
		versuchen(async () => {
			const urteil = await loeschen(id);
			switch (urteil) {
				case 'gibt-es-nicht':
					return GIBT_ES_NICHT;
				case 'geloescht':
					return void (await insRegal('/bohnen', true));
				case 'hat-shots':
					shotKamDazwischen = true;
					return;
				default:
					return urteil satisfies never;
			}
		}, true);

	function fragen(neue: Frage) {
		if (laeuft) return;
		stand = { status: 'offen' };
		frage = neue;
	}

	async function frageSchliessen() {
		frage = undefined;
		if (stand.status === 'offen') stand = { status: 'offen' };
		await tick();
		if (document.activeElement === document.body) ueberschrift.focus();
	}

	const fehlerZu = (feld: keyof typeof angaben) =>
		angaben.allIssues()?.filter(({ path }) => path[1] === feld);

	function benennen({ name, roesterei, roestgrad }: Gefundene): string {
		return `${name}${roesterei ? ` von ${roesterei}` : ''} (${roestgrad})`;
	}
</script>

<svelte:head>
	<title>{vorhandene ? `${vorhandene.name} ändern` : 'Neue Bohne'} · Bohnzo</title>
</svelte:head>

<div class="seite">
	<header>
		<Zurueck href="/bohnen">Bohnen</Zurueck>
		<h1
			tabindex="-1"
			{@attach (element: HTMLHeadingElement) => {
				ueberschrift = element;
			}}
		>
			{vorhandene ? `${vorhandene.name} ändern` : 'Neue Bohne'}
		</h1>
	</header>

	<form novalidate {...formular.enhance(einreichen)}>
		{#if vorhandene}<input {...bohneId.as('hidden', vorhandene.id)} />{/if}
		{@render textfeld('Name', 'name', vorhandene?.name, { required: true })}
		{@render textfeld('Rösterei', 'roesterei', vorhandene?.roesterei)}
		<fieldset aria-describedby="{uid}-roestgrad-fehler">
			<legend>Röstgrad {@render pflicht()}</legend>
			<div class="wahl">
				{#each ROESTGRADE as roestgrad (roestgrad)}
					<label>
						<input
							{...angaben.roestgrad.as('radio', roestgrad, vorhandene?.roestgrad === roestgrad)}
							required
						/>
						<Roestgrad {roestgrad} />
					</label>
				{/each}
			</div>
			{@render fehler(fehlerZu('roestgrad'), `${uid}-roestgrad`)}
		</fieldset>
		{#if !vorhandene}
			<div class="feld">
				<label for="{uid}-roestdatum">Röstdatum</label>
				<input
					id="{uid}-roestdatum"
					aria-describedby="{uid}-roestdatum-fehler"
					{...roestdatum.as('date')}
				/>
				{@render fehler(roestdatum.issues(), `${uid}-roestdatum`)}
			</div>
		{/if}

		<h2>Wenn du magst</h2>
		<div class="feld">
			<Laenderwahl
				bind:herkunft
				aria-invalid={Boolean(fehlerZu('herkunft')?.length)}
				aria-describedby="{uid}-herkunft-fehler"
			/>
			{@render fehler(fehlerZu('herkunft'), `${uid}-herkunft`)}
		</div>
		{#each herkunft as kennung, i (kennung)}
			<input {...angaben.herkunft[i]?.as('hidden', kennung)} />
		{/each}
		{@render textfeld(
			'Geschmackswörter',
			'geschmackswoerter',
			vorhandene?.geschmackswoerter.join(', '),
			{},
			'Bis zu fünf, mit Komma getrennt'
		)}
		{@render textfeld(
			'Arabica in Prozent',
			'arabicaAnteil',
			vorhandene?.arabicaAnteil?.toString(),
			{ inputmode: 'numeric' },
			robusta === null ? 'Der Rest ist Robusta' : `Der Rest ist Robusta: ${robusta} %`
		)}
		<label class="haken">
			<input {...angaben.entkoffeiniert.as('checkbox', vorhandene?.entkoffeiniert ?? false)} />
			Entkoffeiniert
		</label>
		{@render textfeld('Aufbereitung', 'aufbereitung', vorhandene?.aufbereitung, {
			list: `${uid}-aufbereitungen`
		})}
		<datalist id="{uid}-aufbereitungen">
			{#each AUFBEREITUNGEN as aufbereitung (aufbereitung)}
				<option value={aufbereitung}></option>
			{/each}
		</datalist>
		{@render textfeld('Region', 'region', vorhandene?.region)}
		{@render textfeld('Varietät', 'varietaet', vorhandene?.varietaet)}
		{@render textfeld('Anbauhöhe', 'anbauhoehe', vorhandene?.anbauhoehe)}
		{@render textfeld('Shoplink', 'shoplink', vorhandene?.shoplink, {
			inputmode: 'url',
			autocapitalize: 'none',
			spellcheck: false
		})}
		<fieldset aria-describedby="{uid}-pastellfarbe-fehler">
			<legend>Farbe der Karte</legend>
			<div class="wahl">
				{#each PASTELLFARBEN as { pastellfarbe, name } (pastellfarbe)}
					<label class="farbe" style:background="var(--pastell-{pastellfarbe})">
						<input
							{...angaben.pastellfarbe.as(
								'radio',
								pastellfarbe,
								vorhandene?.pastellfarbe === pastellfarbe
							)}
						/>
						{name}
					</label>
				{/each}
			</div>
			{@render fehler(fehlerZu('pastellfarbe'), `${uid}-pastellfarbe`)}
		</fieldset>

		<div class="abschluss">
			{#if !frage}{@render rueckmeldung()}{/if}
			<Knopf type="submit" gesperrt={laeuft}>Speichern</Knopf>
		</div>

		{#if frage?.art === 'doppelt'}
			<Rueckfrage
				titel="{frage.bohnen.map(benennen)[0]} steht schon im Regal."
				abbrechen="Zurück"
				onclose={frageSchliessen}
				antworten={stand.status === 'unklar' ? undefined : trotzdemSpeichern}
			>
				<ul>
					{#each frage.bohnen as bohne (bohne.id)}
						<li>
							<div>
								<b>{bohne.name}</b>
								{#if bohne.roesterei}<p>{bohne.roesterei}</p>{/if}
								<Roestgrad roestgrad={bohne.roestgrad} />
								<p>{ZUSTAND[bohne.zustand]}</p>
								{#if bohne.herkunft.length > 0}
									<p>{bohne.herkunft.map(landname).join(', ')}</p>
								{/if}
								{#if bohne.geschmackswoerter.length > 0}
									<p>{bohne.geschmackswoerter.join(', ')}</p>
								{/if}
							</div>
							{#if !vorhandene && stand.status !== 'unklar'}
								<Knopf gesperrt={laeuft} onclick={() => packungDazulegen(bohne.id)}>
									Neue Packung
								</Knopf>
							{/if}
						</li>
					{/each}
				</ul>
				{#if !vorhandene}<p>Die neue Packung übernimmt nur das Röstdatum.</p>{/if}
				{@render rueckmeldung()}
			</Rueckfrage>
		{/if}
	</form>

	{#if vorhandene}
		{const { id, name } = $derived(vorhandene)}
		<div class="loeschen">
			{#if hatShots}
				<p>{HAT_SHOTS}</p>
			{:else}
				<Knopf leise onclick={() => fragen({ art: 'loeschen' })}>Bohne löschen</Knopf>
			{/if}
		</div>

		{#if frage?.art === 'loeschen'}
			<Rueckfrage
				titel="{name} löschen?"
				abbrechen="Behalten"
				onclose={frageSchliessen}
				antworten={hatShots ? undefined : wirklichLoeschen}
			>
				{#if hatShots}
					<p role="alert">{HAT_SHOTS}</p>
				{:else}
					<p>
						Packungen, Rezepte, Bestellungen und das Bild dazu verschwinden auch. Ein Shot, der noch
						nicht angekommen ist, geht verloren.
					</p>
				{/if}
				{@render rueckmeldung()}
			</Rueckfrage>
		{/if}

		{#snippet wirklichLoeschen()}
			<Knopf gesperrt={laeuft} onclick={() => bohneLoeschen(id)}>Löschen</Knopf>
		{/snippet}
	{/if}
</div>

{#snippet trotzdemSpeichern()}
	<Knopf {...trotzdem.as('submit', true)} leise={!vorhandene} gesperrt={laeuft}>
		{vorhandene ? 'Trotzdem speichern' : 'Trotzdem neu anlegen'}
	</Knopf>
{/snippet}

{#snippet pflicht()}<span class="pflicht">Pflicht</span>{/snippet}

{#snippet textfeld(
	titel: string,
	feld: Textfeld,
	wert: string | null | undefined,
	weiteres: HTMLInputAttributes = {},
	hinweis?: string
)}
	{const id = $derived(`${uid}-${titel.toLowerCase().replaceAll(' ', '-')}`)}
	<div class="feld">
		<label for={id}>
			{titel}
			{#if weiteres.required}{@render pflicht()}{/if}
		</label>
		{#if hinweis}<p id="{id}-hinweis" class="hinweis">{hinweis}</p>{/if}
		<input
			{id}
			autocomplete="off"
			aria-describedby="{id}-hinweis {id}-fehler"
			{...weiteres}
			{...angaben[feld].as('text', wert ?? '')}
		/>
		{@render fehler(fehlerZu(feld), id)}
	</div>
{/snippet}

{#snippet fehler(gefunden: { message: string }[] | undefined, id: string)}
	{#if gefunden?.[0]}<p id="{id}-fehler" class="meldung">{gefunden[0].message}</p>{/if}
{/snippet}

{#snippet rueckmeldung()}
	<div role="alert">
		{#if stand.status === 'unklar'}
			<p class="meldung">
				Keine Antwort. Schau <a href="/bohnen">im Regal</a> nach, ob es geklappt hat.
			</p>
		{:else if stand.status === 'offen' && stand.meldung}
			<p class="meldung">{stand.meldung}</p>
		{/if}
	</div>
{/snippet}

<style>
	.seite {
		display: grid;
		align-content: start;
		gap: 1.5rem;
		width: 100%;
		max-width: 60rem;
		min-width: 0;
		margin-inline: auto;
		padding: 1.5rem var(--rand) 4rem;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem clamp(1rem, 0.2rem + 3.3vw, 3rem);
	}

	h1 {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	h1:focus {
		outline: none;
	}

	h2 {
		margin: 1rem 0 0;
		font: 700 clamp(1.625rem, 1.2rem + 1.7vw, 2.375rem) / 1 var(--kopf);
	}

	form {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	.feld {
		display: grid;
		gap: 0.625rem;
	}

	fieldset {
		display: grid;
		gap: 0.75rem;
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		margin-bottom: 0.375rem;
		padding: 0;
	}

	.pflicht {
		margin-left: 0.25rem;
		padding: 0.125rem 0.625rem;
		border: 0.125rem solid currentColor;
		border-radius: 1rem;
		font-size: 0.75em;
	}

	.hinweis {
		font-size: 0.875em;
		font-weight: 500;
	}

	.feld input {
		width: 100%;
		min-width: 0;
		min-height: 3.5rem;
		padding: 0 1.25rem;
		border: 0.1875rem solid var(--tinte);
		border-radius: 1.75rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		font: inherit;
	}

	.feld input[aria-invalid='true'] {
		border-style: dashed;
	}

	.wahl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;

		& label {
			position: relative;
			display: grid;
			align-items: center;
			min-height: 3.5rem;
			padding: 0 1.25rem;
			border: 0.1875rem solid var(--tinte);
			border-radius: 1.75rem;
			background: var(--tafel);
			color: var(--auf-tafel);
			cursor: pointer;
			touch-action: manipulation;
		}

		& input {
			position: absolute;
			inset: 0;
			z-index: 1;
			margin: 0;
			appearance: none;
			border-radius: inherit;
			cursor: inherit;
		}

		& label:has(:checked) {
			background: var(--haupt);
			color: var(--auf-haupt);
		}

		& .farbe {
			border-color: transparent;
			color: var(--auf-g);
		}

		& .farbe:has(:checked) {
			border-color: var(--tinte);
			box-shadow: inset 0 0 0 0.1875rem var(--tafel);
		}

		& .farbe:has(:checked)::after {
			content: '✓' / '';
		}
	}

	.farbe {
		grid-auto-flow: column;
		gap: 0.5rem;
	}

	.haken {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-height: 3rem;

		& input {
			width: 1.75rem;
			height: 1.75rem;
			margin: 0;
			accent-color: var(--tinte);
		}
	}

	.meldung {
		justify-self: start;
		width: fit-content;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);

		& a {
			color: inherit;
		}
	}

	.abschluss {
		display: grid;
		justify-items: start;
		gap: 1rem;
		margin-top: 1rem;
	}

	.loeschen {
		margin-top: 1.5rem;
	}

	ul {
		display: grid;
		gap: 0.75rem;
		margin: 0 0 1rem;
		padding: 0;
		list-style: none;
	}

	li {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 1rem 1.25rem;
		border-radius: 1.5rem;
		background: color-mix(in oklab, var(--tafel), var(--auf-tafel) 11%);
		overflow-wrap: anywhere;

		& b {
			display: block;
		}

		& > div {
			flex: 1 1 12rem;
			min-width: 0;
		}
	}

	[role='alert']:not(:empty) {
		margin-top: 0.5rem;
	}
</style>
