<script lang="ts">
	import { zeitpunktAlsDatum } from '#lib/datum.ts';
	import { ergebnissatz, grundsatz, herkunftssatz, versionstitel } from '#lib/rezeptsaetze.ts';
	import type { GespeichertesGetraenk } from '#lib/server/rezeptbuch/index.ts';
	import type { Versionsangaben } from '#lib/server/rezeptstand.ts';
	import Krone from './Krone.svelte';
	import VonClaude from './VonClaude.svelte';

	type Props = {
		angaben: Versionsangaben;
		getraenk: GespeichertesGetraenk;
		mahlgradgrund?: string;
	};

	let { angaben, getraenk, mahlgradgrund }: Props = $props();

	const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
	const grund = $derived(grundsatz(angaben, getraenk));
	const strich = $derived(mahlgradgrund ? `– (${mahlgradgrund})` : '–');
	const werte = $derived.by(() => {
		const { mahlgrad, dosis, ertrag, temperatur, angelegtAm, herkunft } = angaben;
		return [
			`Mahlgrad ${mahlgrad === null ? strich : zahlen.format(mahlgrad)}`,
			`${zahlen.format(dosis)}\u00a0g rein`,
			`${zahlen.format(ertrag)}\u00a0g raus`,
			`${zahlen.format(temperatur)}\u00a0°C`,
			zeitpunktAlsDatum(angelegtAm),
			herkunftssatz(herkunft)
		]
			.filter(Boolean)
			.join(', ');
	});
</script>

<span class="angaben">
	<span class="punkt">
		{#if angaben.istBeste}<span class="krone"><Krone /></span>{/if}
		<span class="wort">Version</span>
		{angaben.nummer}<span class="wort">{angaben.istBeste ? ', die beste' : ''}:</span>
	</span>
	<span class="text">
		<b>{versionstitel(angaben)}</b>
		<span>{werte}</span>
		{#if grund}<span>{grund}</span>{/if}
	</span>
	<span class="ergebnis">
		{ergebnissatz(angaben.ergebnis)}
		{#if angaben.ergebnisVonClaude}<br /><VonClaude />{/if}
	</span>
</span>

<style>
	.angaben {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 0.125rem 1rem;
	}

	.punkt {
		position: relative;
		grid-row: 1 / span 2;
		align-self: start;
		display: grid;
		place-items: center;
		width: 3rem;
		height: 3rem;
		margin-top: 0.75rem;
		border-radius: 50%;
		background: var(--kaffee);
		color: var(--milch);
		font: 700 1.5rem / 1 var(--kopf);
	}

	.krone {
		position: absolute;
		bottom: calc(100% - 0.75rem);
		width: 2.125rem;
	}

	.wort {
		position: absolute;
		overflow: hidden;
		width: 1px;
		height: 1px;
		clip-path: inset(50%);
	}

	.text {
		display: grid;
		gap: 0.125rem;
		min-width: 0;
		overflow-wrap: anywhere;

		& > span {
			font-size: max(1rem, 0.8em);
		}
	}

	b {
		font: 700 clamp(1.1875rem, 1rem + 0.8vw, 1.625rem) / 1.15 var(--kopf);
	}

	.ergebnis {
		grid-column: 2;
		font-size: max(1rem, 0.875em);
		font-weight: 800;
	}

	@media (width >= 700px) {
		.angaben {
			grid-template-columns: auto minmax(0, 1fr) auto;
		}

		.punkt {
			grid-row: auto;
			align-self: center;
			width: 3.75rem;
			height: 3.75rem;
			margin-top: 0.5rem;
			font-size: 1.875rem;
		}

		.krone {
			width: 2.625rem;
		}

		.ergebnis {
			grid-column: auto;
			text-align: right;
		}
	}
</style>
