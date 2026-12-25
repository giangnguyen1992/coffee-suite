<script lang="ts">
	import { neuLadenAufhalten } from '#lib/gesperrt.ts';
	import { GETRAENKE } from '#lib/getraenke.ts';
	import type { Shotangaben } from '#lib/server/theke/index.ts';
	import { druckplan } from '#lib/shot/druckplan.ts';
	import { laufenderShotHolen, type Nichtgrund } from '#lib/shot/laufenderShot.svelte.ts';
	import {
		fertigeReihe,
		messreihe,
		vergleichsreihe,
		wertBei,
		type Messwert
	} from '#lib/shot/messreihe.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import Kaffeeberg from './Kaffeeberg.svelte';
	import Knopf from './Knopf.svelte';
	import Shottafel from './Shottafel.svelte';

	const FAST_VOLL = 0.85;
	const UNTERSCHIED_GRAMM = 1.5;
	const NICHTS: Messwert = { ms: 0, gramm: 0, fluss: 0 };

	const genau = new Intl.NumberFormat('de-DE', {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1
	});
	const kurz = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

	const shot = laufenderShotHolen();
	const waage = waageHolen();

	let dialog: HTMLDialogElement;
	let kopfUnten = $state(0);
	let tafel = $state.raw<HTMLElement>();
	let gezeigt = $state.raw(NICHTS);

	const bildschirm = $derived(shot.bildschirm);
	const istOffen = $derived(bildschirm.status !== 'zu');
	const istBeschaeftigt = $derived(shot.beschaeftigt);
	const angaben = $derived('angaben' in bildschirm ? bildschirm.angaben : undefined);
	const stand = $derived('stand' in bildschirm ? bildschirm.stand : undefined);
	const werte = $derived('werte' in bildschirm ? bildschirm.werte : undefined);
	const plan = $derived(angaben && druckplan(angaben.druckverlauf));
	const vergleich = $derived(
		angaben?.vergleich ? vergleichsreihe(angaben.vergleich.kurve, angaben.ertrag) : undefined
	);
	const reihe = $derived.by(() => {
		if (!stand) return;
		if (stand.art === 'laeuft') return messreihe(shot.punkte, stand);
		if (stand.art === 'fertig') return fertigeReihe(shot.punkte, stand);
		const bisZumEnde = shot.punkte.filter(([ms]) => ms <= stand.um);
		return messreihe(bisZumEnde, stand);
	});
	const waageIstWeg = $derived(
		bildschirm.status === 'laeuft' && waage.zustand.verbindung !== 'verbunden'
	);
	const spruch = $derived.by(() => {
		if (!angaben) return '';
		if (bildschirm.status === 'zuWenig') return 'Zu wenig für einen Shot';
		if (waageIstWeg) return 'Die Waage ist weg, ich warte auf sie';
		if (gezeigt.gramm >= FAST_VOLL * angaben.ertrag) return 'Fast voll!';
		const voraus = vergleich ? gezeigt.gramm - wertBei(vergleich, gezeigt.ms).gramm : 0;
		if (voraus >= UNTERSCHIED_GRAMM) return 'Schneller als dein Geist!';
		if (voraus <= -UNTERSCHIED_GRAMM) return 'Dein Geist ist schneller!';
		return `Läuft, ${angaben.person.name}!`;
	});

	$effect(shotSchuetzen);
	$effect(dialogSchalten);
	$effect(fokusHalten);

	function shotSchuetzen() {
		return istBeschaeftigt ? neuLadenAufhalten() : undefined;
	}

	function dialogSchalten() {
		if (!istOffen) return;
		gezeigt = NICHTS;
		dialog.showModal();
		return () => dialog.close();
	}

	function fokusHalten() {
		void [bildschirm.status, waageIstWeg];
		if (!istOffen) return;
		const fokussiert = document.activeElement;
		if (fokussiert === dialog || !dialog.contains(fokussiert)) {
			dialog.querySelector('h1')?.focus();
		}
	}

	function warum(grund: Nichtgrund, { person, getraenk }: Shotangaben): string {
		if (grund.ergebnis === 'verworfen') return 'Die Bestellung dazu gibt es nicht mehr.';
		const eigenes = `${person.kuerzel} ${GETRAENKE[getraenk]}`;
		const ende = 'Die Bestellung ist beendet.';
		if (grund.grund === 'andere-version') {
			return `An der Maschine läuft eine andere Version von „${eigenes}“. ${ende}`;
		}
		const istUnterscheidbar = grund.name !== null && grund.name !== eigenes;
		const anderes = istUnterscheidbar ? `„${grund.name}“` : 'ein anderes Profil';
		return `An der Maschine läuft ${anderes} statt „${eigenes}“. ${ende}`;
	}
</script>

<dialog
	aria-labelledby="shot-titel"
	closedby={bildschirm.status === 'fertig' ? 'closerequest' : 'none'}
	oncancel={(ereignis) => {
		ereignis.preventDefault();
		if (bildschirm.status === 'fertig') void shot.speichern();
	}}
	onclose={() => {
		if (!istOffen) return;
		dialog.showModal();
		if (bildschirm.status === 'fertig') void shot.speichern();
	}}
	{@attach (element: HTMLDialogElement) => {
		dialog = element;
	}}
>
	{#if bildschirm.status === 'zaehltNicht'}
		<div class="nicht">
			<div class="tafel">
				<h1 id="shot-titel" tabindex="-1">Dieser Shot zählt nicht</h1>
				<p>{warum(bildschirm.grund, bildschirm.angaben)}</p>
				<Knopf onclick={shot.allesKlar}>Alles klar</Knopf>
			</div>
		</div>
	{:else if angaben && plan && stand && reihe}
		<Kaffeeberg
			{reihe}
			abschnitte={stand.abschnitte.length}
			zielmenge={angaben.ertrag}
			{plan}
			{vergleich}
			figur={angaben.person.figur}
			fliesst={bildschirm.status === 'laeuft'}
			istFertig={werte !== undefined}
			{kopfUnten}
			{tafel}
			zeigen={(wert) => {
				gezeigt = wert;
			}}
		/>
		<div class="kopf" bind:offsetHeight={kopfUnten}>
			<div class="werte">
				<p class="gramm">
					<b>{werte ? kurz.format(werte.ertrag) : genau.format(gezeigt.gramm)}</b><small>g</small>
				</p>
				<p>
					<b>{werte ? kurz.format(werte.laufzeit) : Math.floor(gezeigt.ms / 1000)}</b><small>
						s
					</small>
				</p>
				<p>
					<b>{genau.format(bildschirm.status === 'laeuft' ? gezeigt.fluss : 0)}</b><small>
						g/s
					</small>
				</p>
			</div>
			{#if !werte}
				<div class="spruch" role="status">
					<h1 id="shot-titel" tabindex="-1">{spruch}</h1>
					{#if waageIstWeg}
						<Knopf onclick={shot.ohneSpeichernWeiter}>Ohne Waage weiter</Knopf>
					{/if}
				</div>
			{/if}
		</div>
		{#if 'werte' in bildschirm}<Shottafel {bildschirm} bind:tafel />{/if}
	{/if}
</dialog>

<style>
	dialog {
		inset: 0;
		width: 100%;
		max-width: none;
		height: 100dvh;
		max-height: none;
		padding: 0;
		border: 0;
		overflow: hidden;
		background: var(--grund);
		color: var(--tinte);
	}

	dialog:modal {
		overscroll-behavior: contain;
	}

	dialog::backdrop {
		overflow: hidden;
		overscroll-behavior: contain;
	}

	h1:focus {
		outline: none;
	}

	.kopf {
		position: relative;
		display: grid;
		gap: 0.5rem 2rem;
		padding: clamp(1rem, 3.4dvh, 1.875rem) var(--rand) 0;
		pointer-events: none;

		& :global(.knopf) {
			pointer-events: auto;
		}
	}

	.werte {
		display: flex;
		align-items: baseline;
		gap: clamp(0.75rem, 3.6vw, 3rem);
		font-size: clamp(2.375rem, min(7vw, 11.5dvh), 5.625rem);
		font-weight: 800;
		line-height: 0.95;
		letter-spacing: -0.03em;
		white-space: nowrap;
		font-variant-numeric: tabular-nums;

		& small {
			margin-left: 0.18em;
			font-size: max(1.125rem, 0.32em);
			letter-spacing: 0;
		}
	}

	.gramm {
		font-size: 1.667em;
		letter-spacing: -0.05em;
	}

	.spruch {
		display: grid;
		justify-items: start;
		align-content: start;
		gap: 0.75rem;

		& h1 {
			font-size: clamp(1.5rem, 1.2rem + 1.6vw, 2.5rem);
		}
	}

	.nicht {
		display: grid;
		place-items: center;
		height: 100%;
		padding: 0.75rem;
	}

	.tafel {
		display: grid;
		justify-items: center;
		gap: 1.5rem;
		width: min(48rem, 100%);
		max-height: 100%;
		padding: clamp(1.5rem, 1rem + 2vw, 3rem);
		overflow: auto;
		border-radius: clamp(1.875rem, 1.5rem + 1.5vw, 3.125rem);
		background: var(--tafel);
		color: var(--auf-tafel);
		text-align: center;

		& :global(:focus-visible) {
			outline-color: var(--auf-tafel);
		}

		& p {
			font-size: var(--groesse-knopf);
			overflow-wrap: anywhere;
			text-wrap: balance;
		}
	}

	@media (width >= 700px) {
		.kopf {
			grid-template-columns: auto minmax(0, 1fr);
		}

		.spruch {
			justify-items: end;
			padding-top: 1rem;
			text-align: right;
		}
	}
</style>
