<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { BILDFORMATE, HOECHSTENS_BYTES, ZU_GROSS } from '#lib/bildgrenzen.ts';
	import { bildSpeichern, karte } from '#lib/bohnenkatalog.remote.ts';
	import { frischHalten, karteFokussieren } from '#lib/frischerStand.svelte.ts';
	import { gesehenAbgleichen } from '#lib/gesehen.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import { landname } from '#lib/laender.ts';
	import { packungswegErzeugen } from '#lib/packungsweg.svelte.ts';
	import type { Gefundene, Kartenstand } from '#lib/server/bohnenkatalog/index.ts';
	import { zeugnisverweiseHalten } from '#lib/zeugnisverweise.svelte.ts';
	import { bildAusZwischenablage, eingefuegteDatei } from '#lib/zwischenablage.ts';
	import Ankunft from './Ankunft.svelte';
	import Bohnenkarte from './Bohnenkarte.svelte';
	import Knopf from './Knopf.svelte';
	import Packungsfrage from './Packungsfrage.svelte';
	import Packungsknoepfe from './Packungsknoepfe.svelte';
	import Umriss from './Umriss.svelte';
	import Zurueck from './Zurueck.svelte';

	type Stand = { status: 'offen'; meldung?: string } | { status: 'liest' } | { status: 'laeuft' };

	const GIBT_ES_NICHT = 'Diese Bohne gibt es nicht mehr.';
	const KEINE_ANTWORT = 'Keine Antwort. Ist das neue Bild nicht zu sehen, versuch es noch einmal.';
	const KEIN_BILD = 'Das lässt sich nicht als Bild lesen. JPEG, PNG und WebP gehen.';
	const NICHTS_KOPIERT = 'In der Zwischenablage ist kein Bild.';
	const VERBOTEN = 'Der Browser erlaubt das Einfügen nicht. Lade das Bild stattdessen hoch.';

	const LISTE = new Intl.ListFormat('de');

	let { geladen }: { geladen: Kartenstand & { bohne: Gefundene } } = $props();

	const uid = $props.id();
	const formular = bildSpeichern.for(uid);
	const { bohneId, datei } = formular.fields;
	const frisch = untrack(() => frischHalten(karte(geladen.bohne.id), { ...geladen, gelesenUm: 0 }));
	const zeugnisse = zeugnisverweiseHalten();
	const weg = packungswegErzeugen({
		frisch,
		onerledigt(bohneId) {
			zeugnisse.auffrischen();
			void vornZeigen(bohneId);
		},
		fokusRetten: karteFokussieren
	});

	let auswahl: HTMLInputElement;
	let ueberschrift: HTMLHeadingElement;
	let albumlink: HTMLAnchorElement | undefined;
	let umgedreht = $state(false);
	let ankunft = $state<'unterwegs' | 'gelandet' | 'abgebrochen'>('unterwegs');
	let neueLaender = $state.raw<Kartenstand['laender']>([]);
	let stand = $state.raw<Stand>({ status: 'offen' });

	let zuletztVorhandene = untrack(() => geladen.bohne);
	const bohne = $derived((zuletztVorhandene = frisch.stand.bohne ?? zuletztVorhandene));
	const beschaeftigt = $derived(stand.status !== 'offen');
	const meldung = $derived.by(() => {
		if (frisch.stand.bohne === null) return GIBT_ES_NICHT;
		return stand.status === 'offen' ? stand.meldung : undefined;
	});
	const ansage = $derived.by(() => {
		switch (bohne.zustand) {
			case 'offen':
				return { titel: `${bohne.name} ist offen` };
			case 'im-schrank': {
				const herkunft = bohne.quelle === 'claude' ? 'Claude hat die Bohne eingetragen. ' : '';
				return { titel: `${bohne.name} ist da`, text: `${herkunft}Sie liegt im Schrank.` };
			}
			case 'getrunken':
				return { titel: `${bohne.name} ist schon getrunken` };
			default:
				return bohne.zustand satisfies never;
		}
	});

	$effect(gesehenPruefen);

	function gesehenPruefen() {
		const { bohne, laender, gesammelte } = frisch.stand;
		const ungesehen = gesehenAbgleichen('album', gesammelte);
		const linkHatFokus = document.activeElement === albumlink;
		neueLaender = bohne ? laender.filter(({ land }) => ungesehen.includes(land)) : [];
		if (linkHatFokus) void fokusHalten();
	}

	async function fokusHalten() {
		await tick();
		if (document.activeElement === document.body) ueberschrift.focus();
	}

	async function vornZeigen(bohneId: number) {
		umgedreht = false;
		await tick();
		document.getElementById(`bohne-${bohneId}`)?.focus();
	}

	function melden(meldung: string) {
		stand = { status: 'offen', meldung };
	}

	async function hochladen(neues: File | undefined) {
		if (!neues || stand.status === 'laeuft') return;
		if (neues.size > HOECHSTENS_BYTES) {
			auswahl.form?.reset();
			return melden(ZU_GROSS);
		}
		stand = { status: 'laeuft' };
		datei.set(neues);
		await tick();
		auswahl.form?.requestSubmit();
	}

	async function einfuegen() {
		if (beschaeftigt) return;
		stand = { status: 'liest' };
		try {
			const kopiertes = await bildAusZwischenablage();
			if (kopiertes) await hochladen(kopiertes);
			else melden(NICHTS_KOPIERT);
		} catch {
			melden(VERBOTEN);
		}
	}

	type Einreichung = Parameters<Parameters<typeof formular.enhance>[0]>[0];

	async function einreichen(einreichung: Einreichung) {
		try {
			await frisch.mitFrischemStand(() => einreichung.submit().updates());
			auswerten(einreichung.result);
		} catch (fehler) {
			if (!auswahl.isConnected) return;
			await neuLadenWennGesperrt(fehler);
			melden(KEINE_ANTWORT);
			void frisch.auffrischen();
		} finally {
			einreichung.element.reset();
		}
	}

	function auswerten(ergebnis: Einreichung['result']) {
		switch (ergebnis) {
			case 'gespeichert':
				stand = { status: 'offen' };
				umgedreht = false;
				return;
			case 'zu-gross':
				return melden(ZU_GROSS);
			case 'kein-bild':
				return melden(KEIN_BILD);
			case 'gibt-es-nicht':
				return melden(GIBT_ES_NICHT);
			case undefined:
				return melden(KEINE_ANTWORT);
			default:
				return ergebnis satisfies never;
		}
	}
</script>

<svelte:head>
	<title>{bohne.name} · Bohnzo</title>
</svelte:head>

<svelte:document
	onvisibilitychange={() => {
		if (document.visibilityState !== 'visible') return;
		gesehenPruefen();
		void frisch.auffrischen();
	}}
/>

<svelte:window
	onpaste={(ereignis) => {
		if (beschaeftigt || document.querySelector('dialog[open]')) return;
		void hochladen(eingefuegteDatei(ereignis));
	}}
/>

<div class="seite">
	<header><Zurueck href="/bohnen#bohne-{bohne.id}">Bohnen</Zurueck></header>

	<div class="platz">
		<Ankunft
			onlandung={() => {
				ankunft = 'gelandet';
			}}
			onabbruch={() => {
				ankunft = 'abgebrochen';
				umgedreht = true;
			}}
		>
			<Bohnenkarte
				{bohne}
				{umgedreht}
				gross
				onumdrehen={(gewendet) => {
					umgedreht = gewendet;
				}}
			>
				{#snippet knoepfe()}<Packungsknoepfe {bohne} {weg} {zeugnisse} />{/snippet}
				{#snippet sticker()}
					{#if neueLaender[0]}
						<span class={['landsticker', ankunft]}>
							<Umriss umriss={neueLaender[0].umriss} art="sticker" />
						</span>
					{/if}
				{/snippet}
			</Bohnenkarte>
		</Ankunft>
	</div>

	<div class="ansage">
		<div class="titel">
			<h1
				tabindex="-1"
				{@attach (element: HTMLHeadingElement) => {
					ueberschrift = element;
				}}
			>
				{ansage.titel}
			</h1>
			{#if ansage.text}<p>{ansage.text}</p>{/if}
		</div>
		<div class="knoepfe">
			<Knopf gesperrt={beschaeftigt} onclick={() => auswahl.click()}>
				{bohne.bildVom ? 'Neues Bild hochladen' : 'Bild hochladen'}
			</Knopf>
			<Knopf leise gesperrt={beschaeftigt} onclick={einfuegen}>Bild einfügen</Knopf>
		</div>
		<div class="darunter">
			{#if neueLaender[0]}
				<a
					href="/bohnen/album#land-{neueLaender[0].land}"
					{@attach (element: HTMLAnchorElement) => {
						albumlink = element;
					}}
				>
					<span class="bild">
						<b>Neu im Album: {LISTE.format(neueLaender.map(({ land }) => landname(land)))}</b>
						<span class="stand">
							{frisch.stand.gesammelte.length} von {frisch.stand.plaetze} Ländern, ansehen
						</span>
					</span>
				</a>
			{/if}
			<div class="rueckmeldung" role="status">
				{#if stand.status === 'laeuft'}
					<p>Das Bild wird gespeichert.</p>
				{:else if stand.status === 'offen' && meldung}
					<p>{meldung}</p>
				{/if}
			</div>
		</div>
	</div>

	<form hidden {...formular.enhance(einreichen)} enctype="multipart/form-data">
		<input {...bohneId.as('hidden', bohne.id)} />
		<input
			{...datei.as('file')}
			accept={BILDFORMATE.join(',')}
			onchange={(ereignis) => {
				if (!beschaeftigt) void hochladen(ereignis.currentTarget.files?.[0]);
			}}
			{@attach (element: HTMLInputElement) => {
				auswahl = element;
			}}
		/>
	</form>
</div>

<Packungsfrage {weg} />

<style>
	.seite {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		gap: 1.5rem;
		min-width: 0;
		padding: 1.5rem var(--rand) 2.5rem;
		overflow: clip;
	}

	header {
		display: flex;
	}

	.platz {
		justify-self: center;
		width: min(100%, 22rem);
	}

	h1 {
		hyphens: auto;
		overflow-wrap: anywhere;
	}

	.ansage {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 0.75rem;
		text-align: center;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		margin-top: 0.75rem;
	}

	.titel,
	.darunter {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		align-content: start;
		justify-items: inherit;
		gap: 0.75rem;
	}

	.darunter {
		min-height: 6rem;
	}

	.rueckmeldung p {
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	h1:focus {
		outline: none;
	}

	a {
		margin-top: 0.5rem;
		border-radius: 0.375rem 1.875rem 1.875rem;
		text-decoration: none;
		touch-action: manipulation;
	}

	.bild {
		display: grid;
		padding: 0.625rem 1.5rem 0.75rem;
		border-radius: inherit;
		background: var(--haupt);
		color: var(--auf-haupt);
		font-size: clamp(1rem, 0.8rem + 0.7vw, 1.375rem);
		line-height: 1.25;
		pointer-events: none;

		& b {
			font: 700 1.3em / 1.15 var(--kopf);
			hyphens: auto;
			overflow-wrap: anywhere;
		}

		& .stand {
			text-decoration: underline;
			text-underline-offset: 0.25em;
		}
	}

	.landsticker {
		--sticker: light-dark(var(--boden), #ff7a5c);
		position: absolute;
		top: -1rem;
		left: -0.75rem;
		width: 7rem;
		rotate: -9deg;
		pointer-events: none;
	}

	@media (prefers-reduced-motion: no-preference) {
		.unterwegs {
			opacity: 0;
		}

		.gelandet {
			animation: aufklatschen 0.46s backwards;
		}

		.bild {
			animation: aufploppen 0.32s ease-out;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.landsticker,
		.bild {
			animation: einblenden 0.25s;
		}
	}

	@keyframes aufklatschen {
		0% {
			transform: translate(-2.5rem, -5.6rem) rotate(-38deg) scale(2.5);
			opacity: 0;
		}
		25% {
			transform: translate(-1.9rem, -4.4rem) rotate(-30deg) scale(2.2);
			opacity: 1;
			animation-timing-function: ease-in;
		}
		70% {
			transform: rotate(3deg) scale(0.92);
		}
	}

	@keyframes aufploppen {
		0% {
			transform: scale(0.6);
			opacity: 0;
		}
		70% {
			transform: scale(1.06);
			opacity: 1;
		}
	}

	@keyframes einblenden {
		from {
			opacity: 0;
		}
	}

	@media (width >= 700px) {
		.seite {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
			column-gap: clamp(2rem, 4.5vw, 4.5rem);
		}

		header {
			grid-column: 1 / -1;
		}

		.platz {
			justify-self: end;
		}

		.ansage {
			grid-template-rows: 1fr auto auto 6rem 1fr;
			justify-items: start;
			text-align: left;
		}

		.titel {
			grid-row: 2;
		}

		.knoepfe {
			grid-row: 3;
			justify-content: start;
			margin-top: 1.5rem;
		}

		.darunter {
			grid-row: 4 / 6;
		}

		.landsticker {
			top: -1.5rem;
			left: -2.75rem;
			width: 10rem;
		}
	}
</style>
