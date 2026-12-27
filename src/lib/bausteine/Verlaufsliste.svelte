<script module lang="ts">
	import { createContext } from 'svelte';
	import type { FrischerStand } from '#lib/frischerStand.svelte.ts';
	import type { Verlaufsstand } from '#lib/server/verlaufsstand.ts';

	const [verlaufHolen, verlaufSetzen] = createContext<{
		readonly frisch: FrischerStand<Verlaufsstand>;
	}>();

	export { verlaufHolen };
</script>

<script lang="ts">
	import { tick, untrack, type Snippet } from 'svelte';
	import { afterNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import { tagesname, uhrzeit } from '#lib/datum.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { claudesworte } from '#lib/claudessaetze.ts';
	import { GEZOGEN_ALS } from '#lib/getraenke.ts';
	import { KEINE_ANTWORT } from '#lib/getraenkweg.svelte.ts';
	import { leererClaudesatz, leererVerlaufssatz } from '#lib/rezeptsaetze.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import type { Person } from '#lib/server/rezeptbuch/index.ts';
	import type { Claudeeintrag, Kurzeintrag } from '#lib/server/verlaufsstand.ts';
	import { nachreichen } from '#lib/shot/nachreichen.svelte.ts';
	import { gemesseneWerte } from '#lib/shot/wertetext.ts';
	import { auffaelligsatz } from '#lib/tippsaetze.ts';
	import { verlaufsliste } from '#lib/verlauf.remote.ts';
	import { verlaufsadresse, type Verlaufsquelle } from '#lib/verlaufsadresse.ts';
	import Bohnensymbol from './Bohnensymbol.svelte';
	import FigurBild from './Figur.svelte';
	import Knopf from './Knopf.svelte';
	import VonClaude from './VonClaude.svelte';

	type Trinkende = Pick<Person, 'kuerzel' | 'name' | 'figur'>;
	type Props = {
		personen: Trinkende[];
		person: Trinkende | undefined;
		bohne: { id: number; name: string } | undefined;
		von: Verlaufsquelle | undefined;
		children: Snippet;
	};
	type Nachladen = { status: 'ruht'; meldung?: string } | { status: 'laeuft' };

	let { personen, person, bohne, von, children }: Props = $props();

	const JE_SEITE = 50;

	const uid = $props.id();
	const direktGeoeffneter = untrack(() => page.params.shotId);
	verlaufSetzen({
		get frisch() {
			return frisch;
		}
	});

	let hoechstens = $state(JE_SEITE);
	const anfrage = $derived(
		verlaufsliste({ von, kuerzel: person?.kuerzel, bohneId: bohne?.id, hoechstens })
	);
	const kommtAusDemSpeicher = untrack(() => anfrage.ready);
	const angefragtUm = kommtAusDemSpeicher ? undefined : performance.now();
	let gesehenerWechsel = nachreichen.standwechsel;
	const frisch = frischHalten(() => anfrage, await untrack(() => anfrage));

	let liste: HTMLElement;
	let rechts: HTMLElement;
	let offener = direktGeoeffneter;
	let nachladen = $state.raw<Nachladen>({ status: 'ruht' });

	const stand = $derived(frisch.stand);
	const tage = $derived(Map.groupBy(stand.eintraege, tagVon));

	$effect(nachgereichteZeigen);
	beiRueckkehr(() => void frisch.auffrischen(), angefragtUm);

	function nachgereichteZeigen() {
		const { standwechsel } = nachreichen;
		if (standwechsel === gesehenerWechsel) return;
		gesehenerWechsel = standwechsel;
		untrack(() => void frisch.auffrischen());
	}

	afterNavigate(({ from, to, type }) => {
		if (!from) return;
		const vorher = offener;
		offener = to?.params?.shotId;
		if (offener) {
			if (type !== 'popstate') detailsOben();
			return;
		}
		const geschlossener = to?.route.id === '/verlauf' ? vorher : undefined;
		if (geschlossener || kommtAusDemSpeicher) void frisch.auffrischen();
		if (geschlossener) void eintragZeigen(geschlossener);
	});

	function ankerVon({ art, id }: Kurzeintrag | Claudeeintrag): string {
		return `${art}-${id}`;
	}

	function tagVon({ zeitpunkt }: Pick<Kurzeintrag, 'zeitpunkt'>): string {
		return tagesname(zeitpunkt, stand.jetzt);
	}

	function detailsOben() {
		rechts.scrollTop = 0;
		if (!liste.checkVisibility()) scrollTo(0, 0);
	}

	async function eintragZeigen(shotId: string) {
		if (document.activeElement !== document.body) return;
		let eintrag = document.getElementById(`shot-${shotId}`);
		while (!eintrag && shotId !== direktGeoeffneter && stand.hatAeltere) {
			if (!(await mehrLaden())) return;
			await tick();
			if (page.params.shotId) return;
			eintrag = document.getElementById(`shot-${shotId}`);
		}
		const zugeklappter = eintrag?.closest('details');
		if (zugeklappter) zugeklappter.open = true;
		eintrag?.focus({ preventScroll: true });
		eintrag?.scrollIntoView({ block: 'nearest' });
	}

	async function mehrLaden(): Promise<boolean> {
		hoechstens += JE_SEITE;
		await frisch.auffrischen();
		if (!frisch.istFrisch) hoechstens -= JE_SEITE;
		return frisch.istDa && frisch.istFrisch;
	}

	async function aeltereZeigen() {
		if (nachladen.status === 'laeuft') return;
		nachladen = { status: 'laeuft' };
		const letzter = stand.eintraege.length;
		const hatGeklappt = await mehrLaden();
		if (!frisch.istDa) return;
		nachladen = { status: 'ruht', meldung: hatGeklappt ? undefined : KEINE_ANTWORT };
		await tick();
		const naechster = stand.eintraege[letzter];
		if (naechster) document.getElementById(ankerVon(naechster))?.focus({ preventScroll: true });
	}
</script>

<div
	class={['liste', { verdeckt: page.params.shotId }]}
	{@attach (element: HTMLElement) => {
		liste = element;
	}}
>
	{#each tage as [tag, eintraege], i (tag)}
		<section aria-labelledby="{uid}-{i}">
			<h2 id="{uid}-{i}">{tag}</h2>
			<ul>
				{#each eintraege as eintrag (ankerVon(eintrag))}
					{#if eintrag.art === 'shot'}{@render zeile(eintrag)}{:else}{@render claudes(eintrag)}{/if}
				{/each}
			</ul>
		</section>
	{:else}
		<p>{von ? leererClaudesatz(bohne?.name) : leererVerlaufssatz(person?.name, bohne?.name)}</p>
	{/each}
	{#if stand.hatAeltere}
		<div>
			<Knopf klein leise gesperrt={nachladen.status === 'laeuft'} onclick={aeltereZeigen}>
				Ältere zeigen
			</Knopf>
		</div>
	{/if}
	<div class="meldung" role="status">
		{#if nachladen.status === 'ruht' && nachladen.meldung}<p>{nachladen.meldung}</p>{/if}
	</div>
	{#if stand.herausgenommene.length > 0}
		<details>
			<summary>Herausgenommen ({stand.herausgenommene.length})</summary>
			<ul>
				{#each stand.herausgenommene as eintrag (eintrag.id)}{@render zeile(eintrag, true)}{/each}
			</ul>
		</details>
	{/if}
</div>
<div
	class="rechts"
	{@attach (element: HTMLElement) => {
		rechts = element;
	}}
>
	{@render children()}
</div>

{#snippet zeile(eintrag: Kurzeintrag, mitTag = false)}
	{const trinkende = $derived(personen.find(({ kuerzel }) => kuerzel === eintrag.kuerzel))}
	<li>
		<a
			id={ankerVon(eintrag)}
			href={verlaufsadresse({
				von,
				kuerzel: person?.kuerzel,
				bohneId: bohne?.id,
				shotId: eintrag.id
			})}
			class={{ verunglueckt: eintrag.verunglueckt }}
			aria-current={eintrag.id === page.params.shotId ? 'page' : undefined}
			data-sveltekit-reset="false"
		>
			<span class="figurplatz">
				{#if trinkende?.figur}
					<FigurBild figur={trinkende.figur} stimmung={eintrag.verunglueckt ? 'pech' : 'wartet'} />
				{/if}
			</span>
			<span class="text">
				<b>
					{von ? 'Shot: ' : ''}{GEZOGEN_ALS[eintrag.gezogenAls]}<span class="wort">
						, {trinkende?.name}
					</span>
				</b>
				<span>
					{#if mitTag}{tagVon(eintrag)},{/if}
					{uhrzeit(eintrag.zeitpunkt)},
					{#if !bohne}{eintrag.bohne},{/if}
					{gemesseneWerte(eintrag) ?? 'ohne Werte'}
				</span>
				{#if eintrag.verunglueckt}
					<span>Verunglückt</span>
				{:else if eintrag.auffaellig}
					<span>{auffaelligsatz(eintrag.auffaellig)}</span>
				{/if}
				{#if eintrag.vonClaude}<span><VonClaude /></span>{/if}
			</span>
		</a>
	</li>
{/snippet}

{#snippet claudes(eintrag: Claudeeintrag)}
	{const { titel, text, begruendung, href } = $derived(claudesworte(eintrag))}
	{const kuerzel = $derived('kuerzel' in eintrag ? eintrag.kuerzel : null)}
	{const seine = $derived(personen.find((eine) => eine.kuerzel === kuerzel))}
	<li>
		<a id={ankerVon(eintrag)} {href}>
			<span class="figurplatz">
				{#if seine?.figur}
					<FigurBild figur={seine.figur} />
				{:else}
					<span class="bohne"><Bohnensymbol /></span>
				{/if}
			</span>
			<span class="text">
				<b>
					{titel}{#if seine}<span class="wort">, {seine.name}</span>{/if}
				</b>
				<span>{uhrzeit(eintrag.zeitpunkt)}, {eintrag.bohne}</span>
				{#if text}<span>{text}</span>{/if}
				{#if begruendung}<span class="begruendung">{begruendung}</span>{/if}
			</span>
		</a>
	</li>
{/snippet}

<style>
	.liste {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.5rem;
		min-width: 0;

		& :global(:is(.haltung, .lid)) {
			animation: none;
		}
	}

	h2,
	summary {
		margin: 0 0 0.375rem;
		font: 700 clamp(1.375rem, 1.2rem + 0.8vw, 1.75rem) / 1.1 var(--kopf);
	}

	ul {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	a {
		display: flex;
		align-items: center;
		gap: 1rem;
		min-height: 4.75rem;
		padding: 0.5rem 1rem;
		border-radius: 1.5rem;
		color: inherit;
		text-decoration: none;
		scroll-margin: 2rem;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;
	}

	a:focus-visible {
		outline-offset: -0.3125rem;
	}

	a:is([aria-current], :active) {
		--glieder: var(--auf-tafel);
		background: var(--tafel);
		color: var(--auf-tafel);
	}

	.verunglueckt {
		& .figurplatz {
			filter: grayscale(1);
			opacity: 0.5;
		}

		& .text {
			opacity: 0.8;
		}
	}

	.figurplatz {
		flex: none;
		display: grid;
		justify-items: center;
		width: 3rem;
	}

	.bohne {
		display: grid;
	}

	.bohne > :global(svg) {
		width: 2rem;
	}

	.text {
		display: grid;
		min-width: 0;
		overflow-wrap: anywhere;

		& b {
			font-size: 1.1em;
			font-weight: 800;
		}

		& > span {
			font-size: 0.9em;
		}
	}

	.begruendung {
		margin-top: 0.25rem;
		padding-left: 0.75rem;
		border-left: 0.1875rem solid color-mix(in oklab, currentColor, transparent 50%);
	}

	.wort {
		position: absolute;
		overflow: hidden;
		width: 1px;
		height: 1px;
		clip-path: inset(50%);
	}

	.meldung:empty {
		display: none;
	}

	.meldung p {
		width: fit-content;
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	summary {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: fit-content;
		min-height: 3rem;
		list-style: none;
		cursor: pointer;
		touch-action: manipulation;

		&::-webkit-details-marker {
			display: none;
		}

		&::before {
			content: '';
			width: 0.5em;
			height: 0.5em;
			margin-inline: 0.125em 0.25em;
			border: solid currentColor;
			border-width: 0 0.16em 0.16em 0;
			rotate: -45deg;
		}
	}

	details[open] > summary::before {
		rotate: 45deg;
	}

	summary:focus-visible {
		outline: 0.3125rem solid var(--tinte);
		outline-offset: 0.25rem;
	}

	.rechts {
		min-width: 0;
	}

	@media (width < 1000px) {
		.verdeckt {
			display: none;
		}
	}

	@media (width >= 1000px) {
		.liste {
			grid-area: 3 / 1;
		}

		.rechts {
			grid-area: 2 / 2 / span 2;
			position: sticky;
			top: 1.5rem;
			align-self: start;
			max-height: calc(100dvh - 3rem);
			overflow-y: auto;
			border-radius: 2.25rem;
		}
	}
</style>
