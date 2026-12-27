<script lang="ts">
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import { erkennen, type Ereignis } from '#lib/waage/erkennung.ts';
	import { VERBINDUNGSSAETZE } from '#lib/waage/verbindungssaetze.ts';
	import { waageHolen, type Verbindung } from '#lib/waage/waage.svelte.ts';
	import { abspielgeraetVon, KURVEN, type Vorgabe } from './abspielgeraet.svelte';
	import Waehler from './Waehler.svelte';

	const ZIELMENGE = 36;
	const ABRISS_MS = 5000;
	const ANFANG: Vorgabe = { kurve: 'shot-2026-12-24T09-19-27', tempo: 1, mitFlag: true };

	const VERBINDUNGSTEXTE: Record<Verbindung, string> = {
		ohneBluetooth: 'Dieser Browser kann kein Bluetooth',
		unbekannt: 'Waage auswählen',
		vergisst: 'Waage auswählen',
		sucht: 'Sucht die Waage …',
		verbunden: 'Verbunden'
	};
	const EREIGNISTEXTE: Record<Exclude<Ereignis['art'], 'fertig'>, string> = {
		laeuft: 'Shot läuft',
		weiter: 'Shot geht weiter',
		keinShot: 'Kein Shot'
	};

	const zehntel = new Intl.NumberFormat('de', {
		minimumFractionDigits: 1,
		maximumFractionDigits: 1
	});
	const hundertstel = new Intl.NumberFormat('de', { maximumFractionDigits: 2 });

	const waage = waageHolen();
	const abspielgeraet = abspielgeraetVon(waage);

	let vorgabe = $state<Vorgabe>({ ...(abspielgeraet.laufend ?? ANFANG) });

	const laufend = $derived(abspielgeraet.laufend);
	const auftrag = $derived(abspielgeraet.auftrag);
	const verbindung = $derived(waage.zustand.verbindung);
	const kurve = $derived(waage.zustand.kurve);
	const gewicht = $derived(kurve.at(-1)?.[1]);
	const groessteLueckeMs = $derived(
		kurve.reduce((groesste, [ms], stelle) => {
			const vorher = kurve[stelle - 1]?.[0] ?? ms;
			return Math.max(groesste, ms - vorher);
		}, 0)
	);
	const ereignisse = $derived(erkennen(kurve, laufend?.zielmenge ?? ZIELMENGE));
	const istAn = $derived(laufend?.simulierteWaage.an ?? true);
	const istVerbindbar = $derived(
		verbindung === 'sucht' || VERBINDUNGSSAETZE[verbindung] !== undefined
	);

	function waageUmschalten() {
		if (istAn) laufend?.simulierteWaage.ausschalten();
		else laufend?.simulierteWaage.einschalten();
	}

	function ereignistext(ereignis: Ereignis): string {
		if (ereignis.art !== 'fertig') return EREIGNISTEXTE[ereignis.art];
		return `Fertig: ${zehntel.format(ereignis.ertrag)} g in ${zehntel.format(ereignis.laufzeit)} s`;
	}
</script>

<section aria-labelledby="waage">
	<h2 id="waage">Waage</h2>
	<p>Eine simulierte Waage spielt eine Kurve ab, als käme sie von der echten.</p>

	<div class="vorgabe">
		<label for="kurve">Kurve</label>
		<select id="kurve" bind:value={vorgabe.kurve}>
			{#each KURVEN as name (name)}
				<option value={name}>{name}</option>
			{/each}
		</select>
	</div>
	<Waehler
		name="Tempo"
		optionen={[
			{ wert: 1, name: 'Echtes Tempo' },
			{ wert: 10, name: 'Zehnmal so schnell' }
		]}
		bind:wert={vorgabe.tempo}
	/>
	<Waehler
		name="Chrome-Flag"
		optionen={[
			{ wert: true, name: 'Mit Chrome-Flag' },
			{ wert: false, name: 'Ohne Chrome-Flag' }
		]}
		bind:wert={vorgabe.mitFlag}
	/>

	<div class="knoepfe">
		<Knopf onclick={() => abspielgeraet.abspielen(vorgabe)}>Abspielen</Knopf>
		<Knopf gesperrt={!laufend} onclick={abspielgeraet.anhalten}>Anhalten</Knopf>
		<Knopf gesperrt={!istVerbindbar} onclick={waage.verbinden}>Waage verbinden</Knopf>
		<Knopf gesperrt={!laufend} onclick={() => void laufend?.simulierteWaage.abreissen(ABRISS_MS)}>
			Verbindung 5 s weg
		</Knopf>
		<Knopf gesperrt={!laufend} onclick={waageUmschalten}>{istAn ? 'Waage aus' : 'Waage an'}</Knopf>
	</div>

	<p class="auftrag" role="status">
		{#if auftrag?.status === 'laedt'}
			„{auftrag.kurve}“ lädt …
		{:else if auftrag?.status === 'gescheitert'}
			„{auftrag.kurve}“ lädt nicht. Versuch es noch einmal.
		{/if}
	</p>

	<div class="stand">
		<p class="verbindung" role="status">{VERBINDUNGSTEXTE[verbindung]}</p>
		<dl>
			<div>
				<dt>Gewicht</dt>
				<dd>{gewicht === undefined ? '–' : `${zehntel.format(gewicht)} g`}</dd>
			</div>
			<div>
				<dt>Messpunkte</dt>
				<dd>{kurve.length}</dd>
			</div>
			<div>
				<dt>Größte Lücke</dt>
				<dd>{hundertstel.format(groessteLueckeMs / 1000)} s</dd>
			</div>
		</dl>
		<ol aria-label="Ereignisse">
			{#each ereignisse as ereignis (`${ereignis.art} ${ereignis.um}`)}
				<li>{ereignistext(ereignis)}</li>
			{/each}
		</ol>
	</div>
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

	.vorgabe {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: start;
		gap: 0.5rem;
	}

	select {
		max-width: 100%;
		min-height: 3rem;
		padding: 0 1.25rem;
		border: 0.1875rem solid currentColor;
		border-radius: 3rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		font: 700 1.125rem var(--text);
	}

	select:focus-visible {
		outline: 0.3125rem solid var(--tinte);
		outline-offset: 0.25rem;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		gap: 1.25rem 1rem;
		margin-bottom: 0.5rem;
	}

	.auftrag {
		min-height: 1.3em;
		overflow-wrap: anywhere;
	}

	.stand {
		display: grid;
		gap: 1rem;
		padding: 1.25rem 1.5rem;
		border-radius: 1.875rem;
		background: var(--tafel);
		color: var(--auf-tafel);
	}

	.verbindung {
		font: 700 var(--groesse-knopf) / 1.1 var(--kopf);
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 2.5rem;
		margin: 0;
	}

	dd {
		min-width: 5ch;
		margin: 0;
		font: 700 var(--groesse-knopf) / 1.1 var(--kopf);
		font-variant-numeric: tabular-nums;
	}

	ol {
		display: grid;
		gap: 0.25rem;
		min-height: 1.3em;
		margin: 0;
		padding-left: 1.5rem;
	}
</style>
