<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import type { Stimmung } from '#lib/figuren.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { zeugnisstand } from '#lib/geschmack.remote.ts';
	import {
		erinnerungszeilen,
		KAUFURTEILE,
		ortssatz,
		stelleInWorten,
		STUFEN,
		URTEILSSTIMMUNG
	} from '#lib/geschmackssaetze.ts';
	import { kroneMerken } from '#lib/gesehen.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import type { Stelle } from '#lib/server/geschmack/index.ts';
	import type { Zeugnisperson, Zeugnisseite } from '#lib/server/zeugnisstand.ts';
	import { wessen } from '#lib/wessen.ts';
	import {
		zeugniswegErzeugen,
		type Antwort,
		type Feld,
		type Punkt
	} from '#lib/zeugnisweg.svelte.ts';
	import Bohnenbild from './Bohnenbild.svelte';
	import Buehne from './Buehne.svelte';
	import Geschmackskarte from './Geschmackskarte.svelte';
	import { huepfen, kroneAufwerfen } from './gleiten.ts';
	import Kaufurteile from './Kaufurteile.svelte';
	import Knopf from './Knopf.svelte';
	import Krone from './Krone.svelte';
	import Zeugnisfigur from './Zeugnisfigur.svelte';
	import Zurueck from './Zurueck.svelte';

	let { geladen }: { geladen: Zeugnisseite } = $props();

	const KLICK_NACH_DEM_ZIEHEN = 80;
	const ALLEIN = 9;

	const frisch = untrack(() => frischHalten(zeugnisstand(geladen.stand.packungId), geladen.stand));
	const weg = untrack(() => zeugniswegErzeugen({ seite: geladen, frisch, bildschirmWechseln }));

	let szene: HTMLElement;
	let ueberschrift: HTMLHeadingElement;
	let ueber = $state.raw<Antwort>();
	let losgelassenUm = -Infinity;
	let huepfer: Animation | undefined;
	let kroneFliegt = $state(false);

	const bohne = $derived(frisch.stand.bohne);
	const dran = $derived(weg.dran);
	const zeigtKarte = $derived(weg.schritt !== 'treppe');
	const zeigtKaufurteile = $derived(weg.schritt !== 'karte');
	const aufDerKarte = $derived(
		weg.personen.flatMap(({ stelle, ...person }) => (stelle ? { ...person, stelle } : []))
	);
	const titel = $derived.by(() => {
		switch (weg.schritt) {
			case 'karte':
				return `Wie war ${bohne.name}?`;
			case 'treppe':
				return `${bohne.name} wieder kaufen?`;
			case 'nachsehen':
				if (weg.neuTraeumende.length > 1) return 'Eure Traumbohne!';
				if (weg.neuTraeumende[0]) return `${wessen(weg.neuTraeumende[0].name)} Traumbohne!`;
				if (weg.bleibtsDabei) return 'Bleibt’s dabei?';
				return weg.istNotiert ? 'Ist notiert' : bohne.name;
			default:
				return weg.schritt satisfies never;
		}
	});
	const ansage = $derived.by(() => {
		if (weg.versuch) return `${inWorten(weg.versuch.antwort)}. Enter stellt sie ab`;
		if (weg.meldung) return weg.meldung;
		const anrede = weg.personen.length > 1 ? `${dran.name}: ` : '';
		if (zeigtKarte && !dran.stelle)
			return `${anrede}Wie schmeckt sie? Zieh dich hin oder tipp hin.`;
		if (zeigtKaufurteile && !dran.kaufurteil) return `${anrede}Würdest du sie wieder kaufen?`;
		if (weg.schritt !== 'nachsehen') {
			return weg.sindAlleFertig && !weg.kannZurTreppe
				? 'Danke!'
				: `${anrede}Zieh dich weiter, wenn was nicht stimmt.`;
		}
		if (weg.bleibtsDabei) return 'Packung leer. Wenn sich was geändert hat, zieh deine Figur.';
		return weg.neuTraeumende.length > 0
			? 'Zwei Zeugnisse, zweimal „Immer wieder“'
			: 'Wenn was nicht stimmt, zieh deine Figur.';
	});

	beiRueckkehr(() => void frisch.auffrischen());

	afterNavigate(({ from }) => {
		if (from && document.activeElement === document.body) {
			ueberschrift.focus({ preventScroll: true });
		}
	});

	async function bildschirmWechseln(wechseln: () => void) {
		const hatteFokus = document.activeElement !== document.body;
		wechseln();
		await tick();
		if (hatteFokus && document.activeElement === document.body) {
			szene.querySelector<HTMLElement>(`[data-platz="bank ${dran.kuerzel}"]`)?.focus();
		}
	}

	function inWorten({ stelle, kaufurteil }: Antwort): string {
		return stelle ? stelleInWorten(stelle) : KAUFURTEILE[kaufurteil];
	}

	function worteZu({ fruehere }: Zeugnisperson, antwort: Antwort): string {
		return antwort.stelle ? ortssatz(antwort.stelle, fruehere) : inWorten(antwort);
	}

	function istVonClaude({ quelle, kaufurteilQuelle }: Zeugnisperson, antwort: Antwort): boolean {
		return (antwort.stelle ? quelle : kaufurteilQuelle) === 'claude';
	}

	function namensschild(person: Zeugnisperson, antwort: Antwort): string {
		const herkunft = istVonClaude(person, antwort) ? ', von Claude' : '';
		return `${person.name}: ${inWorten(antwort)}${herkunft}`;
	}

	function zielBei(fuesse: Punkt, zeiger: Punkt): Antwort | undefined {
		const ziele = [...szene.querySelectorAll<HTMLElement>('[data-ziel]')];
		for (const punkt of [fuesse, zeiger]) {
			const ziel = ziele.find((eines) => liegtIn(punkt, eines.getBoundingClientRect()));
			const kaufurteil = STUFEN.find((stufe) => stufe === ziel?.dataset.ziel);
			if (kaufurteil) return { kaufurteil };
			if (ziel) return { stelle: stelleBei(fuesse) };
		}
	}

	function liegtIn({ x, y }: Punkt, { left, top, right, bottom }: DOMRect): boolean {
		return x >= left && x <= right && y >= top && y <= bottom;
	}

	function stelleBei({ x, y }: Punkt): Stelle {
		const feld = szene.querySelector('.feld');
		if (!feld) throw new Error('Die Geschmackskarte ist nicht zu sehen');
		const { left, bottom, width, height } = feld.getBoundingClientRect();
		const anteil = (strecke: number, ganze: number) => Math.max(0, Math.min(1, strecke / ganze));
		return { fruchtig: anteil(x - left, width), kraeftig: anteil(bottom - y, height) };
	}

	function istNochVomZiehen(): boolean {
		return performance.now() - losgelassenUm < KLICK_NACH_DEM_ZIEHEN;
	}

	async function hinstellen(antwort: Antwort) {
		if (istNochVomZiehen()) return;
		const { kuerzel } = dran;
		const platz = antwort.stelle ? 'karte' : 'treppe';
		const vorher = (figurAuf(platz, kuerzel) ?? figurAuf('bank', kuerzel))?.getBoundingClientRect();
		weg.antworten(kuerzel, antwort);
		await tick();
		const gelandete = figurAuf(platz, kuerzel);
		if (gelandete && vorher) huepfer = huepfen(gelandete, vorher);
	}

	function figurAuf(platz: Feld | 'bank', kuerzel: string): Element | null {
		return szene.querySelector(`[data-platz="${platz} ${kuerzel}"] .figur`);
	}

	function kroneHolen(krone: HTMLElement) {
		const [neue] = untrack(() => weg.neuTraeumende);
		const werfende = neue && figurAuf('bank', neue.kuerzel);
		if (!werfende) return;
		const landen = () => {
			kroneFliegt = false;
		};
		kroneFliegt = true;
		kroneMerken();
		const flug = kroneAufwerfen(krone, werfende, huepfer);
		flug.finished.then(landen, landen);
		return () => flug.cancel();
	}

	function losgelassen({ kuerzel }: Zeugnisperson, ziel: Antwort | undefined) {
		losgelassenUm = performance.now();
		if (ziel) weg.antworten(kuerzel, ziel);
	}

	function antippen({ kuerzel }: Zeugnisperson) {
		if (!istNochVomZiehen()) weg.antippen(kuerzel);
	}

	const griffe = {
		get still() {
			return kroneFliegt;
		},
		weg,
		zielBei,
		worteZu,
		losgelassen,
		antippen,
		gezogen(ziel: Antwort | undefined) {
			ueber = ziel;
		}
	};

	function abstaende(kuerzel: string, { fruchtig, kraeftig }: Stelle): string {
		const andere = aufDerKarte.find((person) => person.kuerzel !== kuerzel)?.stelle;
		const { fruchtig: x, kraeftig: y } = andere ?? { fruchtig, kraeftig: kraeftig + ALLEIN };
		const istErste = aufDerKarte[0]?.kuerzel === kuerzel;
		const stehtLinks = fruchtig < x || (fruchtig === x && istErste);
		return Object.entries({
			x: fruchtig,
			y: kraeftig,
			dx: Math.abs(fruchtig - x),
			dy: Math.abs(kraeftig - y),
			links: Math.min(fruchtig, x),
			rechts: Math.max(fruchtig, x),
			seite: stehtLinks ? -1 : 1
		})
			.map(([name, wert]) => `--${name}: ${wert}`)
			.join('; ');
	}

	function seiteAufDerStufe({ kuerzel, kaufurteil }: Zeugnisperson): number {
		const dort = weg.personen.filter((person) => person.kaufurteil === kaufurteil);
		if (dort.length < 2) return 0;
		return dort[0]?.kuerzel === kuerzel ? -1 : 1;
	}

	function stimmungAufDerBank({ kuerzel, stelle, kaufurteil }: Zeugnisperson): Stimmung {
		const hatAlles = (!zeigtKarte || stelle) && (!zeigtKaufurteile || kaufurteil);
		if (hatAlles) return 'sieg';
		return kuerzel === dran.kuerzel ? 'fragt' : 'wartet';
	}
</script>

<svelte:head>
	<title>Zeugnis für {bohne.name} · Bohnzo</title>
</svelte:head>

<Buehne schmal>
	{#snippet grund()}
		<div
			class={['zeugnis', { nachsehen: weg.schritt === 'nachsehen' }]}
			{@attach (element: HTMLElement) => {
				szene = element;
			}}
		>
			<header>
				{#if weg.spaeterfrage}
					{const { istDieLetzte } = $derived(weg.spaeterfrage)}
					<Zurueck onclick={() => void weg.spaeter(istDieLetzte)}>
						{istDieLetzte ? 'Weiß nicht mehr' : 'Später'}
					</Zurueck>
				{:else if frisch.stand.istLeer}
					<Zurueck href="/" ersetzt={weg.istErledigt}>Start</Zurueck>
				{:else}
					<Zurueck href="/bohnen#bohne-{bohne.id}" ersetzt={weg.istErledigt}>Bohnen</Zurueck>
				{/if}
				<h1
					tabindex="-1"
					{@attach (element: HTMLHeadingElement) => {
						ueberschrift = element;
					}}
				>
					{titel}
				</h1>
			</header>
			{#if zeigtKarte}
				<div class="karte">
					<Geschmackskarte
						bohnen={dran.fruehere}
						ueber={ueber?.stelle ?? weg.versuch?.antwort.stelle}
						antippen={(zeiger) => void hinstellen({ stelle: stelleBei(zeiger) })}
					>
						{#each aufDerKarte as person (person.kuerzel)}
							{const { kuerzel, stelle } = $derived(person)}
							<div class="ort" style={abstaende(kuerzel, stelle)}>
								<Zeugnisfigur
									{person}
									platz="karte"
									stimmung="wartet"
									name={namensschild(person, { stelle })}
									{...griffe}
								>
									{#if istVonClaude(person, { stelle })}
										<span class="schild">von Claude</span>
									{/if}
								</Zeugnisfigur>
							</div>
						{/each}
					</Geschmackskarte>
				</div>
			{/if}
			{#if zeigtKaufurteile}
				<div class="kaufurteile">
					<Kaufurteile
						alsTreppe={weg.schritt === 'treppe'}
						ueber={ueber?.kaufurteil}
						antippen={(kaufurteil) => void hinstellen({ kaufurteil })}
					>
						{#each weg.personen as person (person.kuerzel)}
							{const { kaufurteil } = $derived(person)}
							{#if kaufurteil}
								{const seite = $derived(seiteAufDerStufe(person))}
								<div
									class={['ort', { geteilt: seite !== 0 }]}
									style:--nummer={STUFEN.indexOf(kaufurteil) + 1}
									style:--seite={seite}
								>
									<Zeugnisfigur
										{person}
										platz="treppe"
										stimmung={URTEILSSTIMMUNG[kaufurteil]}
										name={namensschild(person, { kaufurteil })}
										{...griffe}
									>
										{#if istVonClaude(person, { kaufurteil })}
											<span class="schild">von Claude</span>
										{/if}
									</Zeugnisfigur>
								</div>
							{/if}
						{/each}
					</Kaufurteile>
				</div>
			{/if}
			<div class="akte">
				<div class="erinnerung">
					<div class={['tuete', { gekroent: weg.traegtKrone }]}>
						<Bohnenbild {bohne} />
						{#if weg.traegtKrone}
							<span class={['krone', { fliegt: kroneFliegt }]} {@attach kroneHolen}><Krone /></span>
						{/if}
					</div>
					<ul aria-label="Was die App schon weiß">
						{#each erinnerungszeilen(dran.erinnerung) as zeile (zeile)}<li>{zeile}</li>{/each}
					</ul>
				</div>
				<div class="bank">
					{#each weg.personen as person (person.kuerzel)}
						<Zeugnisfigur
							{person}
							platz="bank"
							stimmung={stimmungAufDerBank(person)}
							name={person.name}
							{...griffe}
						>
							<span class={['name', { dran: person.kuerzel === dran.kuerzel }]}>{person.name}</span>
						</Zeugnisfigur>
					{/each}
				</div>
			</div>
		</div>
	{/snippet}
	{#snippet band()}
		<div class="band">
			<p role="status">{ansage}</p>
			<div class="knoepfe">
				{#if weg.kannFehlen}
					{const fehlt = $derived(weg.kannFehlen)}
					<Knopf
						leise
						klein
						gesperrt={weg.istBeschaeftigt}
						onclick={() => void weg.kommtSpaeter(fehlt)}
					>
						{fehlt.name}
						{frisch.stand.istLeer && fehlt.spaeterGesagt ? 'weiß nicht mehr' : 'kommt später'}
					</Knopf>
				{/if}
				{#if weg.schritt === 'treppe'}
					<Knopf leise klein onclick={weg.zurKarte}>Zur Karte</Knopf>
				{:else if weg.kannZurTreppe}
					<Knopf leise klein onclick={weg.zurTreppe}>Zur Treppe</Knopf>
				{:else if weg.schritt === 'nachsehen'}
					{const abschliessen = $derived(weg.bleibtsDabei ? weg.bestaetigen : weg.fertig)}
					<Knopf gesperrt={weg.istBeschaeftigt} onclick={() => void abschliessen()}>
						{weg.bleibtsDabei ? 'Ja, bleibt so' : 'Fertig'}
					</Knopf>
				{/if}
			</div>
		</div>
	{/snippet}
</Buehne>

<style>
	.zeugnis {
		--figurhoehe: clamp(3.75rem, 3.2rem + 2.4vw, 5.5rem);
		place-self: stretch;
		display: grid;
		grid-template: auto minmax(16rem, 1fr) auto / minmax(0, 1fr);
		gap: 0.75rem;
		min-width: 0;
		margin: -0.5rem calc(var(--rand) * -0.25) -1rem;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0 clamp(0.75rem, 0.2rem + 2.5vw, 2.5rem);
	}

	h1 {
		font-size: clamp(1.75rem, 1.25rem + 2.1vw, 3.25rem);
		overflow-wrap: anywhere;
	}

	h1:focus {
		outline: none;
	}

	.karte,
	.kaufurteile {
		display: grid;
		min-height: 0;
	}

	:is(.karte, .kaufurteile, .akte):has(:global(.gezogen)),
	.akte:has(.fliegt) {
		position: relative;
		z-index: 5;
	}

	.ort {
		display: contents;
	}

	.schild {
		position: absolute;
		top: calc(100% - 0.75rem);
		left: 50%;
		padding: 0.3125rem 0.6875rem 0.375rem;
		border-radius: 1.25rem;
		background: var(--auf-tafel);
		color: var(--tafel);
		font: 700 clamp(0.8125rem, 0.7rem + 0.45vw, 1.125rem) / 1 var(--text);
		text-align: center;
		white-space: nowrap;
		translate: -50%;
	}

	.karte .schild {
		--abstand: max(
			0px,
			var(--dx) * 100cqw - var(--breite) * 2.3,
			var(--dy) * 100cqh - var(--figurhoehe) * 0.8
		);
		top: calc(100% - 1rem);
		z-index: 4;
		box-sizing: border-box;
		width: max-content;
		max-width: calc(var(--breite) * 0.92 + var(--abstand) * 99);
		padding-inline: min(0.6875rem, 0.25rem + var(--abstand));
		white-space: normal;
		translate: calc(
			var(--x) * -100% + var(--seite) * max(0px, var(--breite) * 0.13 - var(--abstand))
		);
	}

	.zeugnis:not(.nachsehen) .kaufurteile .schild {
		top: auto;
		bottom: calc(100% + 0.125rem);
	}

	.kaufurteile .geteilt .schild {
		top: calc(100% - 1.25rem);
		width: min-content;
		padding-inline: 0.375rem;
		border-radius: 0.75rem;
		white-space: normal;
	}

	.akte {
		display: flex;
		align-items: end;
		justify-content: space-between;
		gap: 0.75rem;
		min-width: 0;
	}

	.erinnerung {
		display: flex;
		align-items: center;
		gap: clamp(0.5rem, 0.3rem + 0.9vw, 1.25rem);
		min-width: 0;
	}

	.tuete {
		--bildecken: 1rem;
		flex: none;
		width: clamp(3rem, 2.2rem + 3.2vw, 6rem);
	}

	.gekroent {
		position: relative;
		width: clamp(4.25rem, min(1.6rem + 10vw, 20dvh), 11rem);
		margin-top: 1rem;
	}

	.krone {
		position: absolute;
		bottom: 78%;
		left: 17%;
		z-index: 1;
		width: 66%;
		pointer-events: none;
	}

	ul {
		display: grid;
		gap: 0.1875rem;
		margin: 0;
		padding: 0;
		font-size: clamp(0.875rem, 0.7rem + 0.72vw, 1.375rem);
		line-height: 1.15;
		list-style: none;
	}

	li:first-child {
		font-weight: 800;
	}

	.bank {
		--figurhoehe: clamp(4.5rem, 3.7rem + 3.2vw, 7rem);
		display: flex;
		gap: clamp(0rem, -0.6rem + 2.5vw, 2rem);
	}

	.name {
		margin-top: 0.25rem;
		padding: 0.25rem 0.75rem 0.3125rem;
		border-radius: 3rem;
		font: 700 clamp(1.0625rem, 0.9rem + 0.8vw, 1.625rem) / 1 var(--kopf);

		&.dran {
			background: var(--haupt);
			color: var(--auf-haupt);
		}
	}

	.band {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		padding-top: clamp(1.75rem, 1.3rem + 1.6vw, 2.75rem);
		text-wrap: balance;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.75rem;
		margin-bottom: 0.25rem;
	}

	@media (width < 700px) {
		.band p {
			min-height: 2.2em;
		}

		.knoepfe {
			flex-basis: 100%;
			min-height: 3rem;
		}
	}

	@media (width < 1000px) {
		.nachsehen {
			grid-template-rows: auto minmax(14rem, 1fr) 7.5rem auto;
		}
	}

	@media (width >= 1000px) {
		.nachsehen {
			grid-template: auto minmax(20rem, 1fr) / 18rem minmax(0, 1fr) 17.5rem;
			gap: 0.75rem 1.5rem;

			& header {
				grid-column: 1 / -1;
			}

			& .akte {
				grid-area: 2 / 1;
				flex-direction: column;
				align-items: start;
				justify-content: space-between;
			}

			& .erinnerung {
				flex-direction: column;
				align-items: start;
			}

			& .bank {
				gap: 0.75rem;
			}
		}
	}

	@media (prefers-reduced-motion: no-preference) {
		.karte,
		.kaufurteile {
			animation: herein 0.3s ease-out;
		}
	}

	@keyframes herein {
		from {
			opacity: 0;
			transform: scale(0.97);
		}
	}
</style>
