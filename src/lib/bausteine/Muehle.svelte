<script lang="ts">
	import { tick } from 'svelte';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import { GETRAENKE } from '#lib/getraenke.ts';
	import {
		getraenkweg,
		KEINE_ANTWORT,
		UEBERHOLT,
		type Thekenstand
	} from '#lib/getraenkweg.svelte.ts';
	import type {
		Antwortergebnis,
		Dran,
		Eintragergebnis,
		Gesehen,
		Mitrueckgrund,
		Rueckergebnis
	} from '#lib/server/theke/index.ts';
	import { notzettel } from '#lib/notzettel.svelte.ts';
	import { mahlgradwirkung } from '#lib/rezeptsaetze.ts';
	import { mahlgradEintragen, mahlgradZurueck, passtSo } from '#lib/theke.remote.ts';
	import Knopf from './Knopf.svelte';
	import Mahlgradfrage from './Mahlgradfrage.svelte';
	import Vorschlagskarte from './Vorschlagskarte.svelte';

	type Props = {
		dran: Dran;
		muehle: Dran['muehle'];
		theke: Thekenstand;
		shotLaeuft: boolean;
		fokusRetten: () => void;
	};
	type Ergebnis = Eintragergebnis | Antwortergebnis | Rueckergebnis | { ergebnis: 'keine-antwort' };
	type Stand = { status: 'ruht'; letztes?: Ergebnis } | { status: 'laeuft' };
	type Vorschlag = NonNullable<NonNullable<Dran['muehle']>['vorschlag']>;
	type Frage = { gesehen: Gesehen; vorher: string; wirkung?: string };

	const LIEF = { 'zu-schnell': 'zu schnell', 'zu-langsam': 'zu langsam' };
	const WARUM: Record<Mitrueckgrund, string> = {
		gealtert: 'die Bohne ist älter geworden',
		groeber: 'gröber gestellt',
		'beim-einmahlen': 'beim Einmahlen verstellt',
		'neue-packung': 'neue Packung',
		zurueckgestellt: 'zurückgestellt'
	};

	let { dran, muehle, theke, shotLaeuft, fokusRetten }: Props = $props();

	const { format } = new Intl.NumberFormat('de-DE', { maximumFractionDigits: 1 });

	let stand = $state.raw<Stand>({ status: 'ruht' });
	let frage = $state.raw<Frage>();

	const gesperrt = $derived(stand.status === 'laeuft');
	const wert = $derived(dran.mahlgrad.art === 'fehlt' ? null : dran.mahlgrad.wert);
	const mitrueckzeile = $derived.by(() => {
		const { mitgerueckt, umstellenVon } = muehle ?? {};
		if (!mitgerueckt || wert === null) return;
		const { von, grund } = mitgerueckt;
		return von === umstellenVon
			? WARUM[grund]
			: `${format(von)} → ${format(wert)}, ${WARUM[grund]}`;
	});
	const meldung = $derived.by(() => {
		if (stand.status === 'laeuft') return;
		switch (stand.letztes?.ergebnis) {
			case 'ueberholt':
				return UEBERHOLT;
			case 'shot-laeuft':
				return shotLaeuft ? 'Shot läuft' : undefined;
			case 'keine-antwort':
				return KEINE_ANTWORT;
			default:
				return;
		}
	});

	function warum(vorschlag: Vorschlag): string {
		if (vorschlag.herkunft === 'claude') return `Von Claude: ${vorschlag.begruendung}`;
		const { getraenk, person, begruendung } = vorschlag;
		return `${GETRAENKE[getraenk]} von ${person} lief ${LIEF[begruendung]}.`;
	}

	function gesehenLesen(): Gesehen | undefined {
		if (!muehle) return;
		const { aenderungId, vorschlagId, eingemahlen } = muehle;
		const { id: bestellungId, rezeptversionId } = dran;
		return { bestellungId, rezeptversionId, aenderungId, vorschlagId, eingemahlen };
	}

	export function istGesperrt(): boolean {
		return gesperrt;
	}

	export function fragen() {
		const gesehen = gesehenLesen();
		if (gesperrt || !gesehen) return;
		stand = { status: 'ruht' };
		frage = {
			gesehen,
			vorher: wert === null ? '' : format(wert),
			wirkung: muehle?.istVersuch
				? 'Das gilt nur für diesen Versuch.'
				: mahlgradwirkung(gesehen, dran)
		};
	}

	async function frageSchliessen() {
		frage = undefined;
		await tick();
		if (document.activeElement === document.body) fokusRetten();
	}

	const eintragen = (mahlgrad: number, gesehen = gesehenLesen()) =>
		senden(gesehen, (gemeint) => mahlgradEintragen({ gesehen: gemeint, mahlgrad }), mahlgrad);
	const bestaetigen = () => senden(gesehenLesen(), (gesehen) => passtSo({ gesehen }));
	const zurueckstellen = () =>
		senden(gesehenLesen(), (gesehen) => mahlgradZurueck({ gesehen }), muehle?.zurueck ?? null);

	async function senden(
		gesehen: Gesehen | undefined,
		aufrufen: (gesehen: Gesehen) => Promise<Ergebnis>,
		neuer?: number | null
	) {
		if (gesperrt || !gesehen) return;
		const { kuerzel, getraenk, bohneId } = dran;
		stand = { status: 'laeuft' };
		const letztes = await abschicken(() => aufrufen(gesehen), neuer);
		stand = { status: 'ruht', letztes };
		if (letztes.ergebnis === 'umbestellt' && istNochDran(gesehen, letztes.rezeptversionId)) {
			const { rezeptversionId } = letztes;
			getraenkweg.tippen({ kuerzel, getraenk, bohneId, rezeptversionId }, theke);
		}
		if (frage) await frageSchliessen();
	}

	function istNochDran({ bestellungId }: Gesehen, rezeptversionId: number): boolean {
		const { dran: jetzige } = theke.stand;
		return (
			getraenkweg.stand.status !== 'laeuft' &&
			jetzige?.id === bestellungId &&
			jetzige.rezeptversionId === rezeptversionId
		);
	}

	async function abschicken(
		aufrufen: () => Promise<Ergebnis>,
		neuer?: number | null
	): Promise<Ergebnis> {
		const { kuerzel, getraenk } = dran;
		try {
			if (neuer === undefined) return await theke.mitFrischemStand(aufrufen);
			const aenderung = { art: 'mahlgrad', kuerzel, getraenk, neuer } as const;
			return await notzettel.schicken(theke, aufrufen, aenderung);
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
			return { ergebnis: 'keine-antwort' };
		}
	}
</script>

<div class="muehle">
	{#if muehle?.ersterVorschlag}
		{const { mahlgrad, bohne, roestgrad } = $derived(muehle.ersterVorschlag)}
		<p>
			wie bei {bohne}{#if roestgrad}, auch {roestgrad}{/if}
		</p>
		<div class="knoepfe">
			<Knopf klein {gesperrt} onclick={() => eintragen(mahlgrad)}>Eingestellt</Knopf>
			<Knopf klein leise {gesperrt} onclick={fragen}>Andere Zahl</Knopf>
		</div>
	{:else if muehle && dran.mahlgrad.art === 'fehlt'}
		<p>Worauf steht die Mühle gerade?</p>
		<div class="knoepfe"><Knopf klein {gesperrt} onclick={fragen}>Eintragen</Knopf></div>
	{:else if muehle && wert !== null}
		{const { zurueck, vorschlag } = $derived(muehle)}
		{#if mitrueckzeile}<p class="grund">{mitrueckzeile}</p>{/if}
		{#if zurueck !== null}
			<div class="knoepfe">
				<Knopf klein leise {gesperrt} onclick={zurueckstellen}>Zurück auf {format(zurueck)}</Knopf>
			</div>
		{/if}
		{#if vorschlag}
			<Vorschlagskarte titel="Vorschlag: {format(vorschlag.mahlgrad)}" text={warum(vorschlag)}>
				{#snippet knoepfe()}
					<Knopf klein sanft {gesperrt} onclick={() => eintragen(vorschlag.mahlgrad)}>
						{format(vorschlag.mahlgrad)} eingestellt
					</Knopf>
					{@render passtSoKnopf()}
				{/snippet}
			</Vorschlagskarte>
		{:else if muehle.passtSo}
			<p>Lief der letzte Shot gut?</p>
			<div class="knoepfe">{@render passtSoKnopf()}</div>
		{/if}
	{/if}
	<div role="status">
		{#if meldung}<p class="meldung">{meldung}</p>{/if}
	</div>
</div>

{#if frage}
	{const { gesehen, vorher, wirkung } = $derived(frage)}
	<Mahlgradfrage
		{vorher}
		{wirkung}
		{gesperrt}
		eintragen={(mahlgrad) => eintragen(mahlgrad, gesehen)}
		onclose={frageSchliessen}
	/>
{/if}

{#snippet passtSoKnopf()}
	<Knopf klein leise {gesperrt} onclick={bestaetigen}>Passt so</Knopf>
{/snippet}

<style>
	.muehle {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		justify-items: center;
		gap: 0.75rem;
		margin-bottom: 0.75rem;
		overflow-wrap: anywhere;
	}

	.grund::first-letter {
		text-transform: uppercase;
	}

	.knoepfe {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 0.75rem;
		padding-bottom: 0.5rem;
	}

	.meldung {
		padding: 0.375rem 1rem;
		border-radius: 1rem;
		background: var(--haupt);
		color: var(--auf-haupt);
	}

	@media (width >= 700px) {
		.muehle {
			justify-items: start;
		}

		.knoepfe {
			justify-content: start;
		}
	}
</style>
