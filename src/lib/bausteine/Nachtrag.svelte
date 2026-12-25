<script lang="ts">
	import { untrack } from 'svelte';
	import { relativerTag, uhrzeit } from '#lib/datum.ts';
	import { GETRAENKE } from '#lib/getraenke.ts';
	import { handwertLesen, type Handwert } from '#lib/handwerte.ts';
	import {
		nachtragsweg,
		type Ablehnung,
		type Eingabe,
		type OffeneEingabe
	} from '#lib/nachtragsweg.svelte.ts';
	import { warum } from '#lib/shot/nichtgrund.ts';
	import Knopf from './Knopf.svelte';
	import Rueckfrage from './Rueckfrage.svelte';

	const FELDER = [
		{ feld: 'ertrag', titel: 'Gramm in der Tasse' },
		{ feld: 'sekundenDisplay', titel: 'Sekunden am Display' }
	] as const;

	let { stand }: { stand: OffeneEingabe } = $props();

	const uid = $props.id();
	const abgeschickte = untrack(() => (stand.status === 'unklar' ? stand.werte : undefined));
	let formular: HTMLFormElement;
	let fehler = $state.raw<Partial<Record<Handwert, string>>>({});

	const { eingabe } = $derived(stand);
	const istFrage = $derived(eingabe.anlass === 'frage');
	const wartet = $derived(stand.status === 'laeuft' || stand.status === 'beantwortet');

	$effect(vonSelbstSchliessen);

	function vonSelbstSchliessen() {
		if (stand.status === 'beantwortet') formular.querySelector('dialog')?.close();
	}

	function absenden(ereignis: SubmitEvent) {
		ereignis.preventDefault();
		if (stand.status === 'unklar') return nachtragsweg.nochmal();
		if (stand.status !== 'offen') return;
		const eingetippt = new FormData(formular);
		const lesen = (feld: Handwert) => handwertLesen(feld, String(eingetippt.get(feld) ?? ''));
		const [ertrag, sekundenDisplay] = [lesen('ertrag'), lesen('sekundenDisplay')];
		if ('wert' in ertrag && 'wert' in sekundenDisplay) {
			void nachtragsweg.speichern({ ertrag: ertrag.wert, sekundenDisplay: sekundenDisplay.wert });
			return;
		}
		fehler = {
			ertrag: 'fehler' in ertrag ? ertrag.fehler : undefined,
			sekundenDisplay: 'fehler' in sekundenDisplay ? sekundenDisplay.fehler : undefined
		};
		const erstes = FELDER.find(({ feld }) => fehler[feld])?.feld;
		formular.querySelector<HTMLElement>(`[name="${erstes}"]`)?.focus();
	}

	function wessen(eingabe: Eingabe): string {
		const wer = `${eingabe.name}, ${GETRAENKE[eingabe.getraenk]}`;
		if (eingabe.anlass === 'abbruch') return wer;
		const kaffee = eingabe.bohne === null ? wer : `${wer} mit ${eingabe.bohne}`;
		if (eingabe.anlass === 'shot-fertig') return kaffee;
		const tag = relativerTag(eingabe.angetipptAm, new Date());
		return tag === 'heute' ? kaffee : `${kaffee}, ${tag}`;
	}

	function abgelehnt(ablehnung: Ablehnung, bestellte: Eingabe): string {
		switch (ablehnung.ergebnis) {
			case 'nicht-offen':
				return 'Dieser Kaffee ist nicht mehr offen. Vielleicht hat ihn schon jemand eingetragen.';
			case 'shot-laeuft':
				return 'Die Waage zeichnet diesen Shot gerade auf.';
			case 'fremd':
				return warum(ablehnung, bestellte);
			default:
				return ablehnung satisfies never;
		}
	}
</script>

<form
	novalidate
	onsubmit={absenden}
	{@attach (element: HTMLFormElement) => {
		formular = element;
	}}
>
	<Rueckfrage
		titel={eingabe.anlass === 'frage'
			? `Kaffee von ${uhrzeit(eingabe.angetipptAm)}?`
			: 'Wie viel ist drin?'}
		abbrechen={stand.status === 'abgelehnt' ? 'Alles klar' : istFrage ? 'Später' : 'Zurück'}
		onclose={nachtragsweg.schliessen}
		antworten={stand.status === 'abgelehnt' ? undefined : antworten}
	>
		<p>{wessen(eingabe)}</p>
		{#if stand.status !== 'abgelehnt'}
			{#if eingabe.anlass === 'abbruch'}
				<p>Die Kurve ist weg. Trag ein, was du weißt.</p>
			{/if}
			<div class="felder">
				{#each FELDER as { feld, titel } (feld)}
					{const id = $derived(`${uid}-${feld}`)}
					<div class="feld">
						<label for={id}>{titel}</label>
						<input
							{id}
							name={feld}
							value={String(abgeschickte?.[feld] ?? '').replace('.', ',')}
							type="text"
							inputmode="decimal"
							autocomplete="off"
							readonly={stand.status !== 'offen'}
							aria-invalid={fehler[feld] !== undefined}
							aria-describedby="{id}-fehler {uid}-hinweis"
							oninput={() => {
								fehler = { ...fehler, [feld]: undefined };
							}}
						/>
						{#if fehler[feld]}<p id="{id}-fehler" class="meldung">{fehler[feld]}</p>{/if}
					</div>
				{/each}
			</div>
			<p id="{uid}-hinweis">Beides darf leer bleiben</p>
		{/if}
		<div role="alert">
			{#if stand.status === 'unklar'}
				<p class="meldung">Keine Antwort. Ich weiß nicht, ob der Shot gespeichert ist.</p>
			{:else if stand.status === 'offen' && stand.meldung}
				<p class="meldung">{stand.meldung}</p>
			{:else if stand.status === 'abgelehnt'}
				<p class="meldung">{abgelehnt(stand.ablehnung, eingabe)}</p>
			{/if}
		</div>
	</Rueckfrage>
</form>

{#snippet antworten()}
	<Knopf type="submit" gesperrt={wartet}>
		{stand.status === 'unklar' ? 'Nochmal' : 'Speichern'}
	</Knopf>
	{#if istFrage && stand.status !== 'unklar'}
		<Knopf leise gesperrt={wartet} onclick={nachtragsweg.absagen}>Gab keinen</Knopf>
	{/if}
{/snippet}

<style>
	.felder {
		display: grid;
		gap: 1rem;
		margin: 1.25rem 0 0.75rem;
	}

	.feld {
		display: grid;
		align-content: start;
		gap: 0.5rem;
	}

	input {
		width: 100%;
		min-width: 0;
		min-height: 3.5rem;
		padding: 0 1.25rem;
		border: 0.1875rem solid currentColor;
		border-radius: 1.75rem;
		background: none;
		color: inherit;
		font: inherit;
	}

	input[aria-invalid='true'],
	input:read-only {
		border-style: dashed;
	}

	.meldung {
		justify-self: start;
		width: fit-content;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	[role='alert']:not(:empty) {
		margin-top: 0.75rem;
	}

	@media (width >= 700px) {
		.felder {
			grid-template-columns: 1fr 1fr;
		}
	}
</style>
