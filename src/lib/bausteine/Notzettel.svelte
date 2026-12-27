<script lang="ts">
	import { uhrzeit } from '#lib/datum.ts';
	import { BEUGUNG, GETRAENKE } from '#lib/getraenke.ts';
	import { notzettel, zettelVon, type GelesenerStand } from '#lib/notzettel.svelte.ts';
	import { wartende } from '#lib/shot/wartende.svelte.ts';
	import { verbindung } from '#lib/verbindung.svelte.ts';
	import { VERBINDUNGSSAETZE } from '#lib/waage/verbindungssaetze.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import { wessen } from '#lib/wessen.ts';
	import Buehne from './Buehne.svelte';
	import FigurBild from './Figur.svelte';
	import Knopf from './Knopf.svelte';

	let { stand }: { stand: GelesenerStand } = $props();

	const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
	const waage = waageHolen();

	let jetzt = $state(Date.now());
	let vergeblich = $state(false);

	const funk = $derived(waage.zustand.verbindung);
	const satz = $derived(VERBINDUNGSSAETZE[funk]);
	const aufgezeichneter = $derived(
		funk === 'ohneBluetooth' ? undefined : notzettel.aufzeichenbar(jetzt)
	);
	const waageFehlt = $derived(aufgezeichneter && funk !== 'verbunden');
	const wartendeAnzahl = $derived(wartende.alle.length);

	$effect(bestellungAblaufenLassen);

	function bestellungAblaufenLassen() {
		if (notzettel.aufzeichenbarBis === undefined) return;
		const wecker = setTimeout(() => {
			jetzt = Date.now();
		}, notzettel.aufzeichenbarBis - Date.now());
		return () => clearTimeout(wecker);
	}

	async function nochmalVersuchen() {
		vergeblich = false;
		vergeblich = !(await verbindung.nachsehen());
	}
</script>

<Buehne schmal>
	{#snippet grund()}
		<div class="notzettel">
			<header>
				<h1
					tabindex="-1"
					{@attach (element: HTMLHeadingElement) => {
						if (document.activeElement === document.body) element.focus();
					}}
				>
					Keine Verbindung
				</h1>
				<p>Stand von {uhrzeit(new Date(stand.gelesenUm))}</p>
			</header>
			<div class="zettel">
				{#each stand.notzettel as person (person.kuerzel)}
					{const { profil, andereZahl, andereVersion } = $derived(zettelVon(person, stand))}
					<section>
						<div class="wer">
							{#if person.figur}
								<span><FigurBild figur={person.figur} gleit={person.kuerzel} /></span>
							{/if}
							<div>
								<h2>{person.name}</h2>
								{#if profil}
									<p>
										Am Display <b>„{profil.titel}“</b> wählen
									</p>
								{:else}
									<p>Noch nichts auf der Maschine</p>
								{/if}
							</div>
						</div>
						{#if profil}
							<dl>
								<div>
									<dt>Mahlgrad</dt>
									<dd>{profil.mahlgrad === null ? '–' : zahlen.format(profil.mahlgrad)}</dd>
								</div>
								<div>
									<dt>Kaffee rein</dt>
									<dd>{zahlen.format(profil.dosis)}<small>&nbsp;g</small></dd>
								</div>
							</dl>
							{#if andereZahl}<p class="vielleicht">{andereZahl}</p>{/if}
							<p class="klein">Version {profil.nummer} mit {profil.bohne}</p>
						{/if}
						{#if andereVersion}<p class="vielleicht">{andereVersion}</p>{/if}
					</section>
				{/each}
			</div>
		</div>
	{/snippet}
	{#snippet band()}
		<div class="band">
			<div role="status">
				{#if waageFehlt}<p class="gross">Waage einschalten</p>{/if}
				{#if aufgezeichneter}
					<p>
						{wessen(aufgezeichneter.person.name)}
						{GETRAENKE[aufgezeichneter.getraenk]}
						{#if satz}
							zeichne ich auf, sobald die Waage verbunden ist. {satz}
						{:else}
							zeichne ich noch auf und reiche {BEUGUNG[aufgezeichneter.getraenk].ihn} nach.
						{/if}
					</p>
				{:else}
					<p>Ohne Netz zeichne ich nichts auf.</p>
				{/if}
				{#if wartendeAnzahl === 1}
					<p>1 Shot wartet auf diesem Gerät und kommt von selbst nach.</p>
				{:else if wartendeAnzahl > 1}
					<p>{wartendeAnzahl} Shots warten auf diesem Gerät und kommen von selbst nach.</p>
				{/if}
				{#if vergeblich}<p>Noch keine Antwort.</p>{/if}
			</div>
			<div class="knoepfe">
				{#if waageFehlt && satz}
					<Knopf leise klein onclick={() => void waage.verbinden()}>Waage auswählen</Knopf>
				{/if}
				<Knopf leise klein onclick={nochmalVersuchen}>Nochmal versuchen</Knopf>
			</div>
		</div>
	{/snippet}
</Buehne>

<style>
	.notzettel {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto 1fr;
		place-self: stretch;
		gap: 1.25rem;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 0.25rem 1.5rem;
	}

	.zettel {
		display: grid;
		gap: 1.25rem;
		align-content: center;
		padding-bottom: 0.5rem;
	}

	section {
		min-width: 0;
		padding: clamp(1rem, 0.6rem + 1.6vw, 2rem);
		border-radius: clamp(1.5rem, 1.2rem + 1.2vw, 2.5rem);
		background: var(--tafel);
		color: var(--auf-tafel);
		overflow-wrap: anywhere;
	}

	.wer {
		display: flex;
		align-items: center;
		gap: clamp(0.75rem, 1.6vw, 1.5rem);
		font-size: clamp(1.25rem, 1rem + 0.8vw, 1.75rem);
		line-height: 1.15;

		& b {
			font: 700 clamp(1.75rem, 1.1rem + 2vw, 2.75rem) / 1.1 var(--kopf);
			white-space: nowrap;
		}
	}

	span {
		flex: none;
		padding: clamp(0.5rem, 1.2dvh, 0.75rem);
		border-radius: 50%;
		background: var(--grund);

		& > :global(.figur) {
			width: clamp(3.5rem, 9dvh, 6rem);
			aspect-ratio: 1;
		}
	}

	h2 {
		margin: 0 0 0.25rem;
		font: 700 clamp(1.25rem, 1rem + 0.9vw, 1.875rem) / 1 var(--kopf);
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		gap: 0.5rem clamp(1.25rem, 3vw, 3rem);
		margin: clamp(0.75rem, 2.5dvh, 1.5rem) 0 0.5rem;
	}

	dt {
		font-size: clamp(1.125rem, 0.8rem + 1vw, 1.75rem);
		font-weight: 700;
	}

	dd {
		margin: 0;
		font-size: min(4.5rem, 18vw);
		font-weight: 800;
		line-height: 0.95;
		letter-spacing: -0.04em;
		white-space: nowrap;

		& small {
			font-size: 0.38em;
			letter-spacing: 0;
		}
	}

	.klein {
		font-size: max(1rem, 0.75em);
	}

	.vielleicht {
		width: fit-content;
		margin-block: 0.5rem;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
		font-weight: 800;
	}

	.band {
		display: grid;
		gap: 0.75rem 2rem;
		padding-top: clamp(2.25rem, 1.5rem + 3.2vw, 5rem);
		text-wrap: balance;
	}

	.gross {
		margin-bottom: 0.25rem;
		font: 700 clamp(2rem, 1.5rem + 2.2vw, 3.5rem) / 1 var(--kopf);
	}

	.gross ~ p,
	p + p {
		font-size: 0.8em;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		margin-bottom: 0.5rem;
	}

	@media (width < 700px) {
		.notzettel,
		.zettel {
			gap: 0.625rem;
		}

		section {
			padding: 0.75rem;
		}

		.wer > div > * {
			display: inline;
		}

		span {
			padding: 0.375rem;

			& > :global(.figur) {
				width: 2.75rem;
			}
		}

		.wer b {
			font-size: 1.625rem;
		}

		dl {
			margin: 0.5rem 0 0.25rem;
		}
	}

	@media (width >= 700px) {
		.knoepfe {
			padding-top: 1.5rem;
		}

		.zettel {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.wer b {
			font-size: min(2.9vw, 2.75rem);
		}

		dd {
			font-size: clamp(4.5rem, min(11vw, 20dvh), 10rem);
		}

		.band {
			grid-template-columns: 1fr auto;
			align-items: center;
		}
	}
</style>
