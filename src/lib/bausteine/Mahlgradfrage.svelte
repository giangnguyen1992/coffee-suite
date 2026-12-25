<script lang="ts">
	import { mahlgradAusText } from '#lib/mahlgradeingabe.ts';
	import Knopf from './Knopf.svelte';
	import Rueckfrage from './Rueckfrage.svelte';

	type Props = {
		vorher: string;
		wirkung?: string;
		gesperrt: boolean;
		eintragen: (mahlgrad: number) => void;
		onclose: () => void;
	};

	let { vorher, wirkung, gesperrt, eintragen, onclose }: Props = $props();

	const uid = $props.id();
	let feld: HTMLInputElement;
	let fehler = $state<string>();

	function absenden(ereignis: SubmitEvent) {
		ereignis.preventDefault();
		if (gesperrt) return;
		const eingabe = mahlgradAusText(feld.value);
		if ('mahlgrad' in eingabe) return eintragen(eingabe.mahlgrad);
		fehler = eingabe.fehler;
		feld.focus();
	}
</script>

<form novalidate onsubmit={absenden}>
	<Rueckfrage titel="Worauf steht die Mühle?" abbrechen="Zurück" {onclose}>
		{#if wirkung}<p id="{uid}-wirkung">{wirkung}</p>{/if}
		<label for="{uid}-mahlgrad">Mahlgrad</label>
		<input
			id="{uid}-mahlgrad"
			name="mahlgrad"
			inputmode="decimal"
			enterkeyhint="done"
			autocomplete="off"
			value={vorher}
			aria-invalid={fehler !== undefined}
			aria-describedby="{uid}-wirkung {uid}-fehler"
			oninput={() => (fehler = undefined)}
			{@attach (element: HTMLInputElement) => {
				feld = element;
				feld.autofocus = true;
				feld.select();
			}}
		/>
		<div role="alert">
			{#if fehler}<p id="{uid}-fehler" class="meldung">{fehler}</p>{/if}
		</div>
		{#snippet antworten()}
			<Knopf type="submit" {gesperrt}>Eintragen</Knopf>
		{/snippet}
	</Rueckfrage>
</form>

<style>
	form {
		text-align: left;
	}

	label {
		display: block;
		margin: 1rem 0 0.625rem;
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

	[aria-invalid='true'] {
		border-style: dashed;
	}

	.meldung {
		width: fit-content;
		margin-top: 1rem;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}
</style>
