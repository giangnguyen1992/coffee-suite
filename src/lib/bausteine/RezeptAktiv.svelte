<script lang="ts">
	import { GETRAENKE } from '#lib/getraenke.ts';
	import type { Thekenstand } from '#lib/getraenkweg.svelte.ts';
	import type { Person } from '#lib/server/rezeptbuch/index.ts';
	import type { Dran, Startquelle } from '#lib/server/theke/index.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';
	import Buehne from './Buehne.svelte';
	import FigurBild from './Figur.svelte';
	import Gefaess from './Gefaess.svelte';
	import Muehle from './Muehle.svelte';
	import Shotband from './Shotband.svelte';
	import Zurueck from './Zurueck.svelte';

	type Props = {
		figur: NonNullable<Person['figur']>;
		dran: Dran;
		theke: Thekenstand;
		shotLaeuft: boolean;
	};

	let { figur, dran, theke, shotLaeuft }: Props = $props();

	let ueberschrift: HTMLHeadingElement;

	const zahlen = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });
	const waage = waageHolen();
	const muehle = $derived(shotLaeuft ? null : dran.muehle);

	const ansage = $derived.by(() => {
		if (shotLaeuft) return 'Shot läuft';
		if (!kenntMahlgrad(dran.mahlgrad)) return 'Ohne Mahlgrad zeichne ich den Shot nicht auf.';
		const vonSelbst =
			waage.zustand.verbindung === 'verbunden' ? ' Die Waage merkt es von selbst.' : '';
		return `Mahlen, einspannen, an der Maschine starten.${vonSelbst}`;
	});

	function kenntMahlgrad(mahlgrad: Dran['mahlgrad']): boolean {
		if (mahlgrad.art === 'packung-leer') return mahlgrad.wert !== null;
		return mahlgrad.art === 'eingetragen';
	}

	function statt(mahlgrad: Exclude<Dran['mahlgrad'], { art: 'eingetragen' }>): string {
		switch (mahlgrad.art) {
			case 'packung-leer':
				return 'Die Packung ist inzwischen leer';
			case 'vorschlag':
				return `Vorschlag ${zahlen.format(mahlgrad.wert)}`;
			case 'fehlt':
				return 'Noch keiner eingetragen';
			default:
				return mahlgrad satisfies never;
		}
	}

	function woher(quelle: Startquelle): string {
		switch (quelle.art) {
			case 'eigenes-milchgetraenk':
				return `Start wie dein ${GETRAENKE[quelle.getraenk]}`;
			case 'andere-person':
				return `Start wie bei ${quelle.name}`;
			case 'startvorschlag':
				return 'Start nach Claudes Vorschlag';
			case 'tabelle':
				return 'Startwerte nach Röstgrad';
			default:
				return quelle satisfies never;
		}
	}
</script>

<Buehne schmal>
	{#snippet grund()}
		<div class="bereit">
			<header><Zurueck href="/">Start</Zurueck></header>
			<div class="held">
				<FigurBild {figur} gleit={dran.kuerzel} />
				<div class="gefaess"><Gefaess getraenk={dran.getraenk} /></div>
			</div>
			<div class="rezept">
				<h1
					tabindex="-1"
					{@attach (element: HTMLHeadingElement) => {
						ueberschrift = element;
					}}
				>
					{dran.kuerzel}
					{GETRAENKE[dran.getraenk]} ist aktiv
				</h1>
				{#if muehle && dran.mahlgrad.art === 'eingetragen' && muehle.umstellenVon !== null}
					<p class="umstellen">
						Mühle umstellen: {zahlen.format(muehle.umstellenVon)} → {zahlen.format(
							dran.mahlgrad.wert
						)}
					</p>
				{/if}
				<dl>
					<div>
						<dt>
							Mahlgrad{#if muehle?.ersterVorschlag}, Vorschlag{/if}
						</dt>
						{#if dran.mahlgrad.art === 'eingetragen'}
							<dd class="zahl">{zahlen.format(dran.mahlgrad.wert)}</dd>
						{:else if muehle?.ersterVorschlag}
							<dd class="zahl vorgeschlagen">{zahlen.format(muehle.ersterVorschlag.mahlgrad)}</dd>
						{:else}
							<dd class="zahl">–</dd>
							{#if !muehle}<dd class="statt">{statt(dran.mahlgrad)}</dd>{/if}
						{/if}
					</div>
					<div>
						<dt>Kaffee rein</dt>
						<dd class="zahl">{zahlen.format(dran.dosis)}<small>&nbsp;g</small></dd>
					</div>
				</dl>
				<Muehle {dran} {muehle} {theke} {shotLaeuft} fokusRetten={() => ueberschrift.focus()} />
				<p>
					{zahlen.format(dran.ertrag)} g in die Tasse bei {zahlen.format(dran.temperatur)} °C. Das macht
					die Maschine von allein.
				</p>
				<p class="klein">
					mit {dran.bohne}{#if dran.startquelle}<br />{woher(dran.startquelle)}{/if}
				</p>
			</div>
		</div>
	{/snippet}
	{#snippet band()}
		{#if shotLaeuft || !kenntMahlgrad(dran.mahlgrad)}
			<p role="status">{ansage}</p>
		{:else}
			<Shotband {dran} {ansage} />
		{/if}
	{/snippet}
</Buehne>

<style>
	.bereit {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: auto auto 1fr;
		place-self: stretch;
		justify-items: center;
		gap: 1.25rem;
		text-align: center;
	}

	header {
		justify-self: start;
	}

	.held {
		position: relative;

		& > :global(.figur) {
			height: clamp(8rem, 22dvh, 12rem);
		}
	}

	.gefaess {
		position: absolute;
		right: -22%;
		bottom: -3%;
		height: 40%;
		rotate: 5deg;

		& > :global(svg) {
			height: 100%;
		}
	}

	.rezept {
		align-self: center;
		min-width: 0;
		max-width: 100%;
	}

	h1 {
		font-size: clamp(2.125rem, 1.6rem + 2.2vw, 3.5rem);
	}

	h1:focus {
		outline: none;
	}

	.umstellen {
		width: fit-content;
		margin: 1rem auto 0;
		padding: 0.5rem 1.25rem;
		border-radius: 1.5rem;
		background: var(--haupt);
		color: var(--auf-haupt);
		font-size: 1.25em;
		font-weight: 800;
	}

	dl {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.75rem clamp(1.25rem, 5.5vw, 4.375rem);
		margin: 1.25rem 0 0.75rem;
	}

	dt {
		font-size: clamp(1.125rem, 0.8rem + 1.35vw, 2.125rem);
		font-weight: 700;
	}

	dd {
		margin: 0;
	}

	.zahl {
		font-size: min(5.25rem, 21vw);
		font-weight: 800;
		line-height: 0.95;
		letter-spacing: -0.04em;
		white-space: nowrap;
	}

	.zahl small {
		font-size: 0.38em;
		letter-spacing: 0;
	}

	.vorgeschlagen {
		opacity: 0.6;
	}

	.statt {
		max-width: 11em;
	}

	.klein {
		margin-top: 0.5rem;
		font-size: max(1rem, 0.75em);
		overflow-wrap: anywhere;
	}

	@media (width >= 700px) {
		.bereit {
			grid-template-columns: minmax(0, 0.55fr) minmax(0, 1fr);
			grid-template-rows: auto 1fr;
			gap: 1rem clamp(1.5rem, 5vw, 4.5rem);
			text-align: left;
		}

		header {
			grid-column: 1 / -1;
		}

		.held {
			align-self: center;

			& > :global(.figur) {
				height: clamp(11rem, min(28vw, 46dvh), 22rem);
			}
		}

		.umstellen {
			margin-inline: 0;
		}

		dl {
			justify-content: start;
		}

		.zahl {
			font-size: clamp(5.25rem, 12.5vw, 10rem);
		}
	}
</style>
