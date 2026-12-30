<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import { goto } from '$app/navigation';
	import { navigating } from '$app/state';
	import { remove, save, saveBag } from '#lib/beanCatalog.remote.ts';
	import { AUFBEREITUNGEN } from '#lib/einfaerbung.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import { PASTELLFARBEN } from '#lib/pastellfarben.ts';
	import type { Bean, FoundBean } from '#lib/server/beanCatalog/index.ts';
	import Knopf from './Knopf.svelte';
	import Laenderwahl from './Laenderwahl.svelte';
	import Roestgrad, { ROESTGRADE } from './Roestgrad.svelte';
	import Rueckfrage from './Rueckfrage.svelte';
	import Zurueck from './Zurueck.svelte';

	type Stand = { status: 'offen'; meldung?: string } | { status: 'laeuft' } | { status: 'unklar' };
	type Textfeld =
		| 'name'
		| 'roaster'
		| 'region'
		| 'variety'
		| 'altitude'
		| 'processing'
		| 'arabicaShare'
		| 'tastingNotes'
		| 'shopLink';
	const MEHR_ANGABEN = [
		'processing',
		'region',
		'variety',
		'altitude',
		'shopLink'
	] as const satisfies Textfeld[];

	type Frage = { art: 'doppelt'; bohnen: FoundBean[] } | { art: 'loeschen' };

	const KEINE_ANTWORT = 'Keine Antwort. Versuch es noch einmal.';
	const GIBT_ES_NICHT = 'Diese Bohne gibt es nicht mehr.';
	const HAT_SHOTS = 'Zu dieser Bohne ist schon ein Shot gespeichert, deshalb bleibt sie im Regal.';
	const ZUSTAND = { open: 'offen', unopened: 'im Schrank', finished: 'schon getrunken' };

	let { vorhandene }: { vorhandene?: Bean & { id: number } } = $props();

	const uid = $props.id();
	const formular = save.for(uid);
	const {
		details: angaben,
		beanId: bohneId,
		roastDate: roestdatum,
		force: trotzdem
	} = formular.fields;

	let ueberschrift: HTMLHeadingElement;
	let herkunft = $state.raw(untrack(() => vorhandene?.origin ?? []));
	let zeigtMehr = $state(untrack(() => MEHR_ANGABEN.some((feld) => vorhandene?.[feld])));
	let shotKamDazwischen = $state(false);
	let stand = $state.raw<Stand>({ status: 'offen' });
	let frage = $state.raw<Frage>();

	const laeuft = $derived(stand.status === 'laeuft');
	const hatShots = $derived(vorhandene?.hasShots || shotKamDazwischen);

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
				zeigtMehr ||= [...MEHR_ANGABEN, 'pastelColor' as const].some(
					(feld) => fehlerZu(feld)?.length
				);
				await tick();
				einreichung.element
					.querySelector<HTMLElement>('[aria-invalid="true"]:not([type="hidden"])')
					?.focus();
				return;
			}
			const { result } = einreichung;
			switch (result?.result) {
				case undefined:
					return KEINE_ANTWORT;
				case 'not-found':
					return GIBT_ES_NICHT;
				case 'saved':
					return void (await insRegal(`/bohnen#bohne-${result.beanId}`));
				case 'already-exists':
					frage = { art: 'doppelt', bohnen: result.beans };
					return;
				default:
					return result satisfies never;
			}
		}, istWiederholbar);
	}

	const packungDazulegen = (id: number) =>
		versuchen(async () => {
			const urteil = await saveBag({
				beanId: id,
				roastDate: roestdatum.value() || undefined
			});
			switch (urteil) {
				case 'not-found':
					return GIBT_ES_NICHT;
				case 'saved':
					return void (await insRegal(`/bohnen#bohne-${id}`));
				default:
					return urteil satisfies never;
			}
		}, false);

	const bohneLoeschen = (id: number) =>
		versuchen(async () => {
			const urteil = await remove(id);
			switch (urteil) {
				case 'not-found':
					return GIBT_ES_NICHT;
				case 'deleted':
					return void (await insRegal('/bohnen', true));
				case 'has-shots':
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

	function benennen({ name, roaster: roesterei, roastLevel: roestgrad }: FoundBean): string {
		return `${name}${roesterei ? ` von ${roesterei}` : ''} (${roestgrad})`;
	}
</script>

<svelte:head>
	<title>{vorhandene ? `${vorhandene.name} ändern` : 'Neue Bohne'}</title>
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
		<fieldset aria-describedby="{uid}-roestgrad-fehler">
			<legend>Röstgrad</legend>
			<div class="wahl">
				{#each ROESTGRADE as roestgrad (roestgrad)}
					<label>
						<input
							{...angaben.roastLevel.as('radio', roestgrad, vorhandene?.roastLevel === roestgrad)}
							required
						/>
						<Roestgrad {roestgrad} />
					</label>
				{/each}
			</div>
			{@render fehler(fehlerZu('roastLevel'), `${uid}-roestgrad`)}
		</fieldset>
		<h2>Wenn du magst</h2>
		{@render textfeld('Rösterei', 'roaster', vorhandene?.roaster)}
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
		<div class="feld">
			<Laenderwahl
				bind:herkunft
				aria-invalid={Boolean(fehlerZu('origin')?.length)}
				aria-describedby="{uid}-herkunft-fehler"
			/>
			{@render fehler(fehlerZu('origin'), `${uid}-herkunft`)}
		</div>
		{#each herkunft as kennung, i (kennung)}
			<input {...angaben.origin[i]?.as('hidden', kennung)} />
		{/each}
		{@render textfeld(
			'Geschmackswörter, mit Komma getrennt',
			'tastingNotes',
			vorhandene?.tastingNotes.join(', ')
		)}
		{@render textfeld('Arabica in Prozent', 'arabicaShare', vorhandene?.arabicaShare?.toString(), {
			inputmode: 'numeric'
		})}
		<label class="haken">
			<input {...angaben.isDecaf.as('checkbox', vorhandene?.isDecaf ?? false)} />
			Entkoffeiniert
		</label>
		<details bind:open={zeigtMehr}>
			<summary>Mehr Angaben</summary>
			<div class="mehr">
				{@render textfeld('Aufbereitung', 'processing', vorhandene?.processing, {
					list: `${uid}-aufbereitungen`
				})}
				<datalist id="{uid}-aufbereitungen">
					{#each AUFBEREITUNGEN as aufbereitung (aufbereitung)}
						<option value={aufbereitung}></option>
					{/each}
				</datalist>
				{@render textfeld('Region', 'region', vorhandene?.region)}
				{@render textfeld('Varietät', 'variety', vorhandene?.variety)}
				{@render textfeld('Anbauhöhe', 'altitude', vorhandene?.altitude)}
				{@render textfeld('Shoplink', 'shopLink', vorhandene?.shopLink, {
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
									{...angaben.pastelColor.as(
										'radio',
										pastellfarbe,
										vorhandene?.pastelColor === pastellfarbe
									)}
								/>
								{name}
							</label>
						{/each}
					</div>
					{@render fehler(fehlerZu('pastelColor'), `${uid}-pastellfarbe`)}
				</fieldset>
			</div>
		</details>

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
								{#if bohne.roaster}<p>{bohne.roaster}</p>{/if}
								<Roestgrad roestgrad={bohne.roastLevel} />
								<p>{ZUSTAND[bohne.state]}</p>
							</div>
							{#if !vorhandene && stand.status !== 'unklar'}
								<Knopf
									sanft={frage.bohnen.length > 1}
									gesperrt={laeuft}
									onclick={() => packungDazulegen(bohne.id)}
								>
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
		{#if !hatShots}
			<div class="loeschen">
				<Knopf leise onclick={() => fragen({ art: 'loeschen' })}>Bohne löschen</Knopf>
			</div>
		{/if}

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

{#snippet textfeld(
	titel: string,
	feld: Textfeld,
	wert: string | null | undefined,
	weiteres: HTMLInputAttributes = {}
)}
	{const id = $derived(`${uid}-${feld}`)}
	<div class="feld">
		<label for={id}>{titel}</label>
		<input
			{id}
			autocomplete="off"
			aria-describedby="{id}-fehler"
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

	h2 {
		margin: 1rem 0 0;
		font: 700 clamp(1.625rem, 1.2rem + 1.7vw, 2.375rem) / 1 var(--kopf);
	}

	form,
	.mehr {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 1.25rem;
	}

	.mehr {
		margin-top: 0.75rem;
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
		scroll-margin-block: 5rem;
	}

	.feld input[aria-invalid='true'] {
		border-color: var(--kurve);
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
