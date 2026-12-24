<script lang="ts">
	import { enhance } from '$app/forms';
	import Buehne from '#lib/bausteine/Buehne.svelte';
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import Schriftzug from '#lib/bausteine/Schriftzug.svelte';
	import type { PageProps } from './$types';

	const MELDUNGEN = {
		falsch: 'Das war es nicht. Versuch es noch einmal.',
		gesperrt: 'Zu oft falsch. In spätestens einer Minute geht es weiter.'
	};

	let { form }: PageProps = $props();

	let laeuft = $state(false);
</script>

<svelte:head>
	<title>Haushaltspasswort · Bohnzo</title>
</svelte:head>

<Buehne>
	{#snippet grund()}
		<div class="name"><Schriftzug /></div>
	{/snippet}

	<form
		method="POST"
		{@attach enhance(({ cancel, formElement }) => {
			if (laeuft) return cancel();
			laeuft = true;
			return async ({ result, update }) => {
				try {
					await update();
					if (result.type === 'failure') {
						formElement.reset();
						formElement.querySelector('input')?.focus();
					}
				} finally {
					laeuft = false;
				}
			};
		})}
	>
		<h1>Wie heißt das Passwort?</h1>
		<p>Einmal pro Gerät, danach bleibt es offen.</p>
		<label for="passwort">Haushaltspasswort</label>
		<div id="meldung" role="alert">
			{#key form}
				{#if form}<p class="meldung">{MELDUNGEN[form.urteil]}</p>{/if}
			{/key}
		</div>
		<input
			id="passwort"
			name="passwort"
			type="password"
			autocomplete="current-password"
			enterkeyhint="go"
			required
			readonly={laeuft}
			{...form ? { autofocus: true } : {}}
			aria-invalid={form?.urteil === 'falsch'}
			aria-describedby={form ? 'meldung' : undefined}
		/>
		<Knopf type="submit">Aufmachen</Knopf>
	</form>
</Buehne>

<style>
	.name {
		width: min(75%, 22rem, 40dvh);
	}

	form {
		display: grid;
		gap: 0.5rem;
		max-width: 56rem;
		margin-inline: auto;
	}

	label {
		margin-top: 0.75rem;
	}

	.meldung {
		margin-bottom: 0.375rem;
		padding: 0.5rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	input {
		min-width: 0;
		min-height: 3.5rem;
		margin-bottom: 0.5rem;
		padding: 0 1.5rem;
		border: 0.1875rem solid var(--auf-boden);
		border-radius: 3rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		font: inherit;
	}

	@media (width >= 700px) {
		form {
			grid-template-columns: 1fr auto;
			column-gap: 1.25rem;
		}

		h1,
		p,
		label,
		#meldung {
			grid-column: 1 / -1;
		}

		input {
			min-height: 6rem;
			margin-bottom: 0;
			padding-inline: 2.5rem;
		}
	}
</style>
