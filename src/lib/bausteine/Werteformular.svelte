<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { Korrektur } from '#lib/server/rezeptbuch/index.ts';
	import { istErlaubterWert, SHOTWERTE, type Shotwert } from '#lib/shotwerte.ts';
	import Knopf from './Knopf.svelte';

	export type Formularwerte = Record<Shotwert, number | null> & { hatKurve: boolean };
	type Props = {
		werte: Formularwerte;
		laeuft: boolean;
		speichern: (geaenderte: Korrektur) => void;
		abbrechen: () => void;
	};

	let { werte, laeuft, speichern, abbrechen }: Props = $props();

	const TITEL: Record<Shotwert, string> = {
		ertrag: 'Gramm',
		laufzeit: 'Laufzeit (s)',
		sekundenDisplay: 'Sekunden am Display',
		mahlgrad: 'Mahlgrad'
	};

	const zahl = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 3 });
	const uid = $props.id();

	const felder = untrack(felderBilden);
	const eingaben = $state(
		untrack(() =>
			felder.map((feld) => {
				const bekannter = werte[feld];
				return { feld, text: bekannter === null ? '' : zahl.format(bekannter), istFalsch: false };
			})
		)
	);

	let formular: HTMLFormElement;

	function felderBilden(): Shotwert[] {
		const mitLaufzeit = werte.laufzeit !== null || werte.hatKurve;
		const mitDisplay = werte.sekundenDisplay !== null || werte.laufzeit === null;
		return [
			'ertrag',
			...(mitLaufzeit ? (['laufzeit'] as const) : []),
			...(mitDisplay ? (['sekundenDisplay'] as const) : []),
			'mahlgrad'
		];
	}

	function bereich(feld: Shotwert): string {
		const { von, bis, schritt } = SHOTWERTE[feld];
		const stufen = schritt === 0.5 ? 'in halben Strichen' : 'höchstens eine Nachkommastelle';
		return `${zahl.format(von)} bis ${zahl.format(bis)}, ${stufen}`;
	}

	function zahlAus(text: string): number {
		const ziffern = text.trim().replace(',', '.');
		return /^\d+(\.\d+)?$/.test(ziffern) ? Number(ziffern) : NaN;
	}

	async function einreichen(ereignis: SubmitEvent) {
		ereignis.preventDefault();
		if (laeuft) return;
		const geaenderte: Korrektur = {};
		for (const eingabe of eingaben) {
			const { feld, text } = eingabe;
			const neuer = text.trim() === '' ? null : zahlAus(text);
			eingabe.istFalsch = false;
			if (neuer === werte[feld]) continue;
			if (neuer !== null && istErlaubterWert(feld, neuer)) geaenderte[feld] = neuer;
			else eingabe.istFalsch = true;
		}
		if (!eingaben.some(({ istFalsch }) => istFalsch)) return speichern(geaenderte);
		await tick();
		formular.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
	}
</script>

<form
	novalidate
	aria-label="Werte ändern"
	onsubmit={einreichen}
	{@attach (element: HTMLFormElement) => {
		formular = element;
		element.querySelector('input')?.focus();
	}}
>
	{#each eingaben as eingabe (eingabe.feld)}
		{const id = $derived(`${uid}-${eingabe.feld}`)}
		<div>
			<label for={id}>{TITEL[eingabe.feld]}</label>
			<input
				{id}
				inputmode="decimal"
				autocomplete="off"
				readonly={laeuft}
				aria-invalid={eingabe.istFalsch}
				aria-describedby={eingabe.istFalsch ? `${id}-fehler` : undefined}
				bind:value={eingabe.text}
				oninput={() => {
					eingabe.istFalsch = false;
				}}
			/>
			{#if eingabe.istFalsch}
				<p id="{id}-fehler" role="alert">Erlaubt: {bereich(eingabe.feld)}</p>
			{/if}
		</div>
	{/each}
	<div class="knoepfe">
		<Knopf klein type="submit" gesperrt={laeuft}>Speichern</Knopf>
		<Knopf klein leise gesperrt={laeuft} onclick={abbrechen}>Abbrechen</Knopf>
	</div>
</form>

<style>
	form {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr));
		align-items: start;
		gap: 1rem 1.25rem;
	}

	label {
		display: block;
		margin-bottom: 0.375rem;
		font-size: 0.9em;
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

	input[aria-invalid='true'] {
		border-color: var(--kurve);
	}

	p {
		width: fit-content;
		margin-top: 0.5rem;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
		font-size: 0.8em;
	}

	.knoepfe {
		grid-column: 1 / -1;
		display: flex;
		flex-wrap: wrap;
		gap: 1rem;
	}
</style>
