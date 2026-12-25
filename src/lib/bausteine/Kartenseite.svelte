<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { BILDFORMATE, HOECHSTENS_BYTES, ZU_GROSS } from '#lib/bildgrenzen.ts';
	import { bildSpeichern, karte } from '#lib/bohnenkatalog.remote.ts';
	import { frischHalten, karteFokussieren } from '#lib/frischerStand.svelte.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import { packungswegErzeugen } from '#lib/packungsweg.svelte.ts';
	import type { Gefundene } from '#lib/server/bohnenkatalog/index.ts';
	import { bildAusZwischenablage, eingefuegteDatei } from '#lib/zwischenablage.ts';
	import Ankunft from './Ankunft.svelte';
	import Bohnenkarte from './Bohnenkarte.svelte';
	import Knopf from './Knopf.svelte';
	import Packungsfrage from './Packungsfrage.svelte';
	import Packungsknoepfe from './Packungsknoepfe.svelte';
	import Zurueck from './Zurueck.svelte';

	type Stand = { status: 'offen'; meldung?: string } | { status: 'liest' } | { status: 'laeuft' };

	const GIBT_ES_NICHT = 'Diese Bohne gibt es nicht mehr.';
	const KEINE_ANTWORT = 'Keine Antwort. Ist das neue Bild nicht zu sehen, versuch es noch einmal.';
	const KEIN_BILD = 'Das lässt sich nicht als Bild lesen. JPEG, PNG und WebP gehen.';
	const NICHTS_KOPIERT = 'In der Zwischenablage ist kein Bild.';
	const VERBOTEN = 'Der Browser erlaubt das Einfügen nicht. Lade das Bild stattdessen hoch.';

	let { geladene }: { geladene: Gefundene } = $props();

	const uid = $props.id();
	const formular = bildSpeichern.for(uid);
	const { bohneId, datei } = formular.fields;
	const frisch = untrack(() => frischHalten(karte(geladene.id), { bohne: geladene, gelesenUm: 0 }));
	const weg = packungswegErzeugen({
		frisch,
		onerledigt: (bohneId) => void vornZeigen(bohneId),
		fokusRetten: karteFokussieren
	});

	let auswahl: HTMLInputElement;
	let umgedreht = $state(false);
	let stand = $state.raw<Stand>({ status: 'offen' });

	let zuletztVorhandene = untrack(() => geladene);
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
		if (document.visibilityState === 'visible') void frisch.auffrischen();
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
			onabbruch={() => {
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
				{#snippet knoepfe()}<Packungsknoepfe {bohne} {weg} />{/snippet}
			</Bohnenkarte>
		</Ankunft>
	</div>

	<div class="ansage">
		<h1>{ansage.titel}</h1>
		{#if ansage.text}<p>{ansage.text}</p>{/if}
		<div class="knoepfe">
			<Knopf gesperrt={beschaeftigt} onclick={() => auswahl.click()}>
				{bohne.bildVom ? 'Neues Bild hochladen' : 'Bild hochladen'}
			</Knopf>
			<Knopf leise gesperrt={beschaeftigt} onclick={einfuegen}>Bild einfügen</Knopf>
		</div>
		<div class="rueckmeldung" role="status">
			{#if stand.status === 'laeuft'}
				<p>Das Bild wird gespeichert.</p>
			{:else if stand.status === 'offen' && meldung}
				<p>{meldung}</p>
			{/if}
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

	.rueckmeldung {
		min-height: 6rem;

		& p {
			padding: 0.375rem 1rem;
			border-radius: 1rem;
			background: var(--haupt);
			color: var(--auf-haupt);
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
			align-self: center;
			justify-items: start;
			text-align: left;
		}

		.knoepfe {
			justify-content: start;
			margin-top: 1.5rem;
		}
	}
</style>
