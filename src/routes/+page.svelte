<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import type { RemoteQuery } from '$app/server';
	import { navigating, page } from '$app/state';
	import Auswahl from '#lib/bausteine/Auswahl.svelte';
	import Bohnensymbol from '#lib/bausteine/Bohnensymbol.svelte';
	import Bohnenwechsel from '#lib/bausteine/Bohnenwechsel.svelte';
	import Buehne from '#lib/bausteine/Buehne.svelte';
	import FigurBild from '#lib/bausteine/Figur.svelte';
	import Getraenkewahl from '#lib/bausteine/Getraenkewahl.svelte';
	import { figurenBewegen, plaetzeMerken } from '#lib/bausteine/gleiten.ts';
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import Nachfrage from '#lib/bausteine/Nachfrage.svelte';
	import NichtUebertragen from '#lib/bausteine/NichtUebertragen.svelte';
	import Notzettel from '#lib/bausteine/Notzettel.svelte';
	import RezeptAktiv from '#lib/bausteine/RezeptAktiv.svelte';
	import Ruhe from '#lib/bausteine/Ruhe.svelte';
	import Sprechblase from '#lib/bausteine/Sprechblase.svelte';
	import Uebernahmefrage from '#lib/bausteine/Uebernahmefrage.svelte';
	import Uhrsymbol from '#lib/bausteine/Uhrsymbol.svelte';
	import Verwerffrage from '#lib/bausteine/Verwerffrage.svelte';
	import Winkel from '#lib/bausteine/Winkel.svelte';
	import Zurueck from '#lib/bausteine/Zurueck.svelte';
	import { beansInStock } from '#lib/beanCatalog.remote.ts';
	import { relativerTag, uhrzeit } from '#lib/datum.ts';
	import type { Figur } from '#lib/figuren.ts';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { neuLadenWennGesperrt } from '#lib/gesperrt.ts';
	import { getraenkAus, GETRAENKE } from '#lib/getraenke.ts';
	import {
		getraenkweg,
		KEINE_ANTWORT,
		nachfrageadresse,
		personenadresse,
		rezeptadresse
	} from '#lib/getraenkweg.svelte.ts';
	import { nachfrageweg } from '#lib/nachfrageweg.svelte.ts';
	import { nachtragsweg } from '#lib/nachtragsweg.svelte.ts';
	import { notzettel } from '#lib/notzettel.svelte.ts';
	import { figurWaehlen } from '#lib/rezeptbuch.remote.ts';
	import { rezepteadresse } from '#lib/rezepteadresse.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import { laufenderShotHolen } from '#lib/shot/laufenderShot.svelte.ts';
	import type { Dran } from '#lib/server/theke/index.ts';
	import { nachreichen } from '#lib/shot/nachreichen.svelte.ts';
	import { wartende } from '#lib/shot/wartende.svelte.ts';
	import { stand } from '#lib/theke.remote.ts';
	import { auffaelligsatz } from '#lib/tippsaetze.ts';
	import { verbindung } from '#lib/verbindung.svelte.ts';
	import { waageHolen } from '#lib/waage/waage.svelte.ts';

	type Person = (typeof theke.stand.personen)[number];

	const RUHT_NACH = 3 * 60 * 1000;

	let ruht = $state(false);
	let letzterTipp = $state(performance.now());

	const waage = waageHolen();
	const shot = laufenderShotHolen();
	const anfrage = stand();
	let gesehenerWechsel = standwechsel();
	const kommtAusDemSpeicher = anfrage.ready;
	const angefragtUm = kommtAusDemSpeicher ? -Infinity : performance.now();
	const bohnenanfrage = beansInStock();
	const erste = Promise.all([ausDemSpeicher(anfrage), ausDemSpeicher(bohnenanfrage)]);
	const [ersterStand, ersteBohnen] = await (kommtAusDemSpeicher && bohnenanfrage.ready
		? erste
		: verbindung.beobachten(erste));
	letzterTipp = performance.now();
	const theke = frischHalten(anfrage, ersterStand);
	const bohnen = frischHalten(bohnenanfrage, ersteBohnen);

	let szene: HTMLElement;
	let abgang: HTMLElement;
	let vorher: ReturnType<typeof plaetzeMerken> | undefined;
	let istVorherVerbraucht = false;
	let fokussiert: Element | null = null;
	let suchend = $state<string>();
	let gefragterAbgelehnter = $state<string>();
	let abgelaufener = $state.raw<typeof theke.stand>();
	let warOffen = false;
	let warWeg = false;

	const weg = $derived(getraenkweg.stand);
	const personen = $derived(theke.stand.personen);
	const offeneBohnen = $derived(theke.stand.offeneBohnen);
	const shotIstVorbei = $derived(theke.stand === abgelaufener);
	const shotLaeuft = $derived(theke.stand.shot !== null && !shotIstVorbei);
	const dran = $derived(shotIstVorbei ? null : theke.stand.dran);
	const gewaehlt = $derived(
		personen.find(({ kuerzel, figur }) => figur && kuerzel === page.url.searchParams.get('person'))
	);
	const sucht = $derived(personen.find(({ kuerzel }) => kuerzel === suchend));
	const abgelehnter = $derived(
		wartende.abgelehnte.find(({ shotId }) => shotId === gefragterAbgelehnter)
	);
	const wechselnde = $derived.by(() => {
		if (weg.status !== 'laeuft') return;
		const { kuerzel, uebernehmen } = weg.tipp;
		const istBesetzt = dran && dran.kuerzel !== kuerzel && dran.id !== uebernehmen;
		return istBesetzt ? undefined : personen.find((person) => person.kuerzel === kuerzel);
	});
	const aktives = $derived(
		theke.istFrisch &&
			!wechselnde &&
			(dran?.uebertragung === 'aktiv' || dran?.uebertragung === 'ohne-uebertragen')
			? dran
			: undefined
	);
	const gescheitertes = $derived(
		dran?.uebertragung === 'nicht-erreichbar' || dran?.uebertragung === 'login-ungueltig'
			? dran
			: undefined
	);
	const gefragterShot = $derived(gewaehlt?.figur ? page.url.searchParams.get('shot') : null);
	const bereit = $derived(aktives && istAufSeinerSeite(aktives) ? aktives : undefined);
	const nichtUebertragenes = $derived(
		gescheitertes && istAufSeinerSeite(gescheitertes) ? gescheitertes : undefined
	);
	const gedrueckt = $derived(
		weg.status === 'laeuft'
			? [weg.naechster, weg.tipp].find((tipp) => tipp?.kuerzel === gewaehlt?.kuerzel)?.getraenk
			: undefined
	);
	const bildschirm = $derived(
		[
			ruht
				? 'ruhe'
				: verbindung.istWeg
					? 'notzettel'
					: gefragterShot
						? `nachfrage ${gefragterShot}`
						: bereit
							? 'bereit'
							: nichtUebertragenes
								? 'gescheitert'
								: 'start',
			gewaehlt?.kuerzel
		].join(' ')
	);
	const gespeichertes = $derived(
		shot.meldung ?? nachtragsweg.gespeichert ?? nachreichen.meldung ?? nachfrageweg.meldung
	);
	const zeile = $derived.by((): { text: string; href?: string } | undefined => {
		if (gespeichertes) return { text: gespeichertes };
		if (shotLaeuft) return { text: 'Shot läuft' };
		if (wechselnde) return huepftGerade(wechselnde);
		if (!theke.istFrisch || !dran) return;
		if (aktives) {
			const { profil } = aktives;
			const text =
				aktives.uebertragung === 'aktiv'
					? `${profil} ist aktiv`
					: `${aktives.name} ist dran: am Display „${profil}“ wählen`;
			return { text, href: rezeptadresse(aktives) };
		}
		if (gescheitertes) {
			const warum =
				gescheitertes.uebertragung === 'login-ungueltig'
					? 'das Fellow-Login gilt nicht mehr'
					: 'die Maschine ist nicht erreichbar';
			const text = `${gescheitertes.name} ist dran, aber ${warum}`;
			return { text, href: rezeptadresse(gescheitertes) };
		}
		if (dran.uebertragung === 'uebertraegt') return huepftGerade(dran);
		const text = `${dran.name} ist dran, aber das Rezept ist vielleicht nicht auf der Maschine`;
		return { text, href: personenadresse(dran.kuerzel) };
	});
	const ansage = $derived.by(() => {
		if (gespeichertes) return gespeichertes;
		if (gedrueckt) return 'Rezept hüpft auf die Maschine …';
		const { meldung, nurBeimShot } = weg.status === 'ruht' ? weg : {};
		if (shotLaeuft) return (nurBeimShot && meldung) || 'Shot läuft';
		if (offeneBohnen.length === 0) return 'Mach erst eine Packung auf';
		if (meldung && !nurBeimShot) return meldung;
		if (!theke.istFrisch) return KEINE_ANTWORT;
		return dran && dran.kuerzel !== gewaehlt?.kuerzel ? `${dran.name} ist dran` : undefined;
	});

	$effect(bildschirmWechseln);
	$effect(verlorenenFokusSuchen);
	$effect(zurRuheKommen);
	$effect(shotAblaufenLassen);
	$effect(aufEigenenShotAchten);
	$effect(nachtraegenFolgen);
	$effect(standMerken);
	$effect(verbindungFolgen);
	beiRueckkehr(zurueckkehren, kommtAusDemSpeicher ? undefined : angefragtUm);

	beforeNavigate(() => {
		figurenMerken();
		auswahlSchliessen();
		ablehnungSchliessen();
		getraenkweg.verlassen();
	});
	afterNavigate(({ from, to }) => {
		if (istVorherVerbraucht) vorher = undefined;
		if (!from) return;
		if (from.route.id !== to?.route.id) {
			void bohnen.auffrischen();
			if (kommtAusDemSpeicher) void theke.auffrischen();
		}
		if (document.activeElement === document.body) ueberschriftFokussieren();
	});

	function istAufSeinerSeite({ kuerzel, getraenk }: Dran): boolean {
		return (
			kuerzel === gewaehlt?.kuerzel &&
			getraenk === getraenkAus(page.url.searchParams.get('getraenk'))
		);
	}

	function huepftGerade({ kuerzel, name }: { kuerzel: string; name: string }) {
		const text = `${name} ist dran, das Rezept hüpft gerade auf die Maschine`;
		return { text, href: personenadresse(kuerzel) };
	}

	function ausDemSpeicher<Stand>(anfrage: RemoteQuery<Stand>): PromiseLike<Stand> {
		return anfrage.ready ? Promise.resolve(anfrage.current) : anfrage;
	}

	function standwechsel(): number {
		return nachtragsweg.standwechsel + nachreichen.standwechsel;
	}

	function shotAblaufenLassen() {
		const dieser = theke.stand;
		if (!dieser.shot) return;
		const vergangen = performance.now() - theke.uebernommenUm;
		const wecker = setTimeout(() => {
			abgelaufener = dieser;
		}, dieser.shot.giltNoch - vergangen);
		return () => clearTimeout(wecker);
	}

	function aufEigenenShotAchten() {
		const istZu = shot.bildschirm.status === 'zu';
		untrack(() => {
			if (istZu !== warOffen) return;
			warOffen = !istZu;
			if (istZu) void nachDemShot();
			else if (ruht) wachBleiben();
		});
	}

	function nachtraegenFolgen() {
		const wechsel = standwechsel();
		if (wechsel === gesehenerWechsel) return;
		gesehenerWechsel = wechsel;
		untrack(() => void theke.auffrischen());
	}

	function standMerken() {
		notzettel.merken(theke.stand, Math.max(theke.gelesenNach, angefragtUm));
	}

	function verbindungFolgen() {
		if (verbindung.istWeg) {
			warWeg = true;
			ablehnungSchliessen();
		} else if (warWeg) {
			warWeg = false;
			untrack(() => void nachDemAusfall());
		}
	}

	async function nachDemAusfall() {
		void bohnen.auffrischen();
		await nachreichen.alle();
		await theke.auffrischen();
	}

	async function nachDemShot() {
		letzterTipp = performance.now();
		void theke.auffrischen();
		await tick();
		if (document.activeElement === document.body) ueberschriftFokussieren();
	}

	function figurenMerken() {
		vorher = plaetzeMerken(szene);
		istVorherVerbraucht = false;
	}

	function bildschirmWechseln() {
		void bildschirm;
		if (!vorher) return;
		scrollTo(0, 0);
		figurenBewegen(szene, abgang, vorher);
		istVorherVerbraucht = true;
		if (!untrack(() => navigating.to)) vorher = undefined;
	}

	function mitGleiten(wechseln: () => void) {
		figurenMerken();
		wechseln();
		void tick().then(() => {
			bildschirmWechseln();
			if (document.activeElement === document.body) ueberschriftFokussieren();
		});
	}

	function verlorenenFokusSuchen() {
		void [bildschirm, theke.stand, waage.zustand.verbindung, abgelehnter];
		void fokusRetten();
	}

	async function fokusRetten() {
		await tick();
		if (!fokussiert || fokussiert.isConnected || document.activeElement !== document.body) return;
		const mensch = fokussiert.closest<HTMLElement>('.mensch')?.dataset.kuerzel;
		const selbe = document.querySelector<HTMLElement>(`.mensch[data-kuerzel="${mensch}"]`);
		if (selbe) selbe.focus();
		else ueberschriftFokussieren();
	}

	function ueberschriftFokussieren() {
		szene.querySelector('h1')?.focus();
	}

	function zurRuheKommen() {
		if (ruht || weg.status === 'laeuft' || shot.beschaeftigt || shotLaeuft) return;
		const freiAb = dran ? theke.uebernommenUm + dran.freiIn : 0;
		const ruhtAb = Math.max(letzterTipp + RUHT_NACH, freiAb);
		const wecker = setTimeout(() => void einschlafen(), ruhtAb - performance.now());
		return () => clearTimeout(wecker);
	}

	async function einschlafen() {
		figurenMerken();
		for (const dialog of document.querySelectorAll('dialog')) dialog.close();
		ruht = true;
		if (page.url.search) await goto('/', { replace: true, reset: false });
	}

	function wachBleiben() {
		letzterTipp = performance.now();
		if (!ruht) return;
		figurenMerken();
		ruht = false;
		void theke.auffrischen();
	}

	function zurueckkehren() {
		void bohnen.auffrischen();
		if (!ruht) {
			figurenMerken();
			void theke.auffrischen();
		}
		wachBleiben();
	}

	async function waehlen(kuerzel: string, figur: Figur) {
		try {
			return await theke.mitFrischemStand(() => figurWaehlen({ kuerzel, figur }));
		} catch (fehler) {
			await neuLadenWennGesperrt(fehler);
			await theke.auffrischen();
			const gehoertIhr = personen.some((p) => p.kuerzel === kuerzel && p.figur === figur);
			return theke.istFrisch && gehoertIhr ? 'gewaehlt' : 'keine-antwort';
		}
	}

	function auswahlOeffnen(kuerzel: string) {
		suchend = kuerzel;
		void theke.auffrischen();
	}

	function auswahlSchliessen() {
		suchend = undefined;
	}

	function ablehnungSchliessen() {
		gefragterAbgelehnter = undefined;
	}

	function blaseVon({ kuerzel, nachfragen, nachzutragende }: Person) {
		const { duell, regler, hinweis, zeugnis } = nachfragen;
		const abgelehnter = wartende.abgelehnte.find((shot) => shot.kuerzel === kuerzel);
		const aelteste = nachzutragende.find(wartetNicht);
		if (duell) return { art: 'frage' as const, offene: duell };
		if (abgelehnter) return { art: 'abgelehnt' as const, abgelehnter };
		if (aelteste) return { art: 'nachtrag' as const, aelteste };
		if (regler) return { art: 'frage' as const, offene: regler };
		if (hinweis) return { art: 'hinweis' as const, hinweis };
		return zeugnis && { art: 'zeugnis' as const, zeugnis };
	}

	function brauchtPlatz(person: Person): boolean {
		const gezeigte = blaseVon(person);
		if (gezeigte?.art === 'zeugnis' || gezeigte?.art === 'abgelehnt') return true;
		return gezeigte?.art === 'hinweis' && gezeigte.hinweis.art === 'auffaellig';
	}

	function wartetNicht({ bestellungId }: { bestellungId: number }): boolean {
		return !wartende.alle.some((shot) => shot.bestellungId === bestellungId);
	}

	async function begruessen(kuerzel: string) {
		if (page.url.searchParams.get('person') !== kuerzel) await goto(personenadresse(kuerzel));
		await tick();
		if (document.activeElement === document.body) ueberschriftFokussieren();
	}
</script>

<svelte:head>
	<title>Bohnzo</title>
</svelte:head>

<svelte:document
	onfocusin={() => {
		fokussiert = document.activeElement;
	}}
	onpointerdown={() => {
		if (!ruht) wachBleiben();
	}}
	onclick={() => {
		if (ruht) wachBleiben();
	}}
	onkeydown={(ereignis) => {
		if (ruht) ereignis.preventDefault();
		wachBleiben();
	}}
/>

<div
	class="szene"
	{@attach (element: HTMLElement) => {
		szene = element;
	}}
>
	<div class="wach" inert={ruht}>
		<div
			class="abgang"
			aria-hidden="true"
			{@attach (element: HTMLElement) => {
				abgang = element;
			}}
		></div>
		{#if verbindung.istWeg}
			<Notzettel stand={theke.stand} />
		{:else if gefragterShot && gewaehlt?.figur}
			{const { kuerzel } = $derived(gewaehlt)}
			{#key page.url.search}
				<svelte:boundary onerror={(fehler) => void nachfrageweg.ladenGescheitert(kuerzel, fehler)}>
					<Nachfrage
						{kuerzel}
						shotId={gefragterShot}
						istBeimKaffee={page.url.searchParams.has('getraenk')}
						figur={gewaehlt.figur}
						{theke}
						bildschirmWechseln={mitGleiten}
						{start}
					/>
					{#snippet failed()}{@render start()}{/snippet}
				</svelte:boundary>
			{/key}
		{:else if bereit && gewaehlt?.figur}
			{const { kuerzel, getraenk, bohneId } = $derived(bereit)}
			<RezeptAktiv
				figur={gewaehlt.figur}
				dran={bereit}
				{theke}
				{shotLaeuft}
				wieBisher={(rezeptversionId) =>
					getraenkweg.tippen({ kuerzel, getraenk, bohneId, rezeptversionId }, theke)}
			/>
		{:else if nichtUebertragenes && gewaehlt?.figur}
			{const { kuerzel, getraenk, bohneId, rezeptversionId } = $derived(nichtUebertragenes)}
			<NichtUebertragen
				figur={gewaehlt.figur}
				dran={nichtUebertragenes}
				{theke}
				{shotLaeuft}
				nochmal={() => getraenkweg.tippen({ kuerzel, getraenk, bohneId, rezeptversionId }, theke)}
			/>
		{:else}
			{@render start()}
		{/if}
	</div>
	{#if ruht}<Ruhe {personen} />{/if}
</div>

{#if sucht}
	{#key sucht.kuerzel}
		<Auswahl
			person={sucht}
			{personen}
			waehlen={(figur) => waehlen(sucht.kuerzel, figur)}
			ongewaehlt={() => begruessen(sucht.kuerzel)}
			onclose={auswahlSchliessen}
		/>
	{/key}
{/if}

{#if weg.status === 'fragt' && !verbindung.istWeg}
	{const { tipp, bestellung } = $derived(weg)}
	{const andere = $derived(personen.find(({ kuerzel }) => kuerzel === bestellung.kuerzel))}
	{#if andere}
		<Uebernahmefrage
			person={andere}
			{bestellung}
			uebernehmen={() => getraenkweg.tippen({ ...tipp, uebernehmen: bestellung.id }, theke)}
			warten={getraenkweg.verlassen}
		/>
	{/if}
{/if}

{#if abgelehnter && !verbindung.istWeg}
	{const { shotId } = $derived(abgelehnter)}
	<Verwerffrage
		shot={abgelehnter}
		verwerfen={() => wartende.vergessen(shotId)}
		onclose={ablehnungSchliessen}
	/>
{/if}

{#snippet start()}
	<Buehne>
		{#snippet grund()}
			<div class={['start', { gewaehlt, eng: offeneBohnen.length > 1 }]}>
				<header>
					{#if gewaehlt}
						<Zurueck href="/">Start</Zurueck>
						<h1 tabindex="-1">Was gibt’s, {gewaehlt.name}?</h1>
					{:else}
						<h1 tabindex="-1">Wer hat Durst?</h1>
					{/if}
					{#if !gewaehlt || offeneBohnen.length === 0}
						<Bohnenwechsel
							frisch={bohnen}
							offene={offeneBohnen}
							ongeschlossen={() => {
								if (!ruht) void theke.auffrischen();
							}}
						/>
					{/if}
				</header>
				<div class="leute">
					{#if gewaehlt?.figur}
						{const kuerzel = $derived(gewaehlt.kuerzel)}
						<a class="mensch" data-kuerzel={kuerzel} href={rezepteadresse({ kuerzel })}>
							<FigurBild
								figur={gewaehlt.figur}
								stimmung={gedrueckt
									? 'laeuft'
									: blaseVon(gewaehlt)?.art === 'frage'
										? 'fragt'
										: 'wartet'}
								gleit={kuerzel}
							/>
							<span class="rezepte">Meine Rezepte</span>
						</a>
						{@render blase(gewaehlt)}
					{:else}
						{#each personen as person, stelle (person.kuerzel)}
							{const { kuerzel, name, figur } = $derived(person)}
							{#if figur}
								<a
									class="mensch"
									data-kuerzel={kuerzel}
									href={personenadresse(kuerzel)}
									onclick={() => void theke.auffrischen()}
								>
									<FigurBild
										{figur}
										stimmung={blaseVon(person)?.art === 'frage' ? 'fragt' : 'wartet'}
										gleit={kuerzel}
									/>
									<span>{name}</span>
								</a>
							{:else}
								<button
									class="mensch"
									type="button"
									data-kuerzel={kuerzel}
									onclick={() => auswahlOeffnen(kuerzel)}
								>
									{@render umriss()}
									<span>{name}</span>
								</button>
							{/if}
							{@render blase(person, stelle + 1)}
						{/each}
					{/if}
				</div>
			</div>
		{/snippet}

		{#if gewaehlt}
			{#key gewaehlt.kuerzel}
				<div class="tresen">
					<Getraenkewahl
						person={gewaehlt}
						bohnen={offeneBohnen}
						vorgewaehlte={Number(page.url.searchParams.get('bohne'))}
						{gedrueckt}
						tippen={(getraenk, bohneId) => {
							waage.getraenkAngetippt();
							getraenkweg.tippen({ kuerzel: gewaehlt.kuerzel, getraenk, bohneId }, theke);
						}}
					/>
				</div>
			{/key}
		{:else if personen.some(brauchtPlatz)}
			<div class="platz-fuer-blasen"></div>
		{/if}

		{#snippet band()}
			{#if gewaehlt}
				<p class="hinweis" role="status">{ansage}</p>
			{:else}
				<div class="ansage">
					{#if zeile && !zeile.href}
						<p class="zeile" role="status">{zeile.text}</p>
					{:else if zeile}
						<a class="zeile" href={zeile.href} onclick={() => void theke.auffrischen()}>
							{zeile.text}
							<Winkel />
						</a>
					{/if}
					<div class="bohnen">
						<Knopf href="/bohnen" leise>
							<span class="mit-symbol">
								<Bohnensymbol />
								Bohnen
							</span>
						</Knopf>
						<Knopf href="/verlauf" leise>
							<span class="mit-symbol">
								<Uhrsymbol />
								Verlauf
							</span>
						</Knopf>
					</div>
				</div>
			{/if}
		{/snippet}
	</Buehne>
{/snippet}

{#snippet blase(person: Person, spalte?: number)}
	{const jetzt = $derived(new Date(theke.stand.gelesenUm))}
	{const gezeigte = $derived(blaseVon(person))}
	{#if gezeigte?.art === 'frage'}
		{const offene = $derived(gezeigte.offene)}
		{const tag = $derived(relativerTag(offene.zeitpunkt, jetzt))}
		<Sprechblase
			titel="Wie war der?"
			text="{tag}, {uhrzeit(offene.zeitpunkt)}, {GETRAENKE[offene.getraenk]}"
			{spalte}
			href={nachfrageadresse(person.kuerzel, offene.shotId)}
		/>
	{:else if gezeigte?.art === 'abgelehnt'}
		{const { shotId, tropfenUm, getraenk } = $derived(gezeigte.abgelehnter)}
		{const tag = $derived(relativerTag(new Date(tropfenUm), jetzt))}
		{const wann = $derived(uhrzeit(new Date(tropfenUm)))}
		<Sprechblase
			titel="Shot nicht gespeichert"
			text="{tag === 'heute' ? wann : `${tag}, ${wann}`}, {GETRAENKE[getraenk]}"
			{spalte}
			onclick={() => {
				gefragterAbgelehnter = shotId;
			}}
		/>
	{:else if gezeigte?.art === 'nachtrag'}
		{const aelteste = $derived(gezeigte.aelteste)}
		{const tag = $derived(relativerTag(aelteste.angetipptAm, jetzt))}
		{const getraenk = $derived(GETRAENKE[aelteste.getraenk])}
		<Sprechblase
			titel="Kaffee von {uhrzeit(aelteste.angetipptAm)}?"
			text={tag === 'heute' ? getraenk : `${tag}, ${getraenk}`}
			{spalte}
			onclick={() => nachtragsweg.fragen(person, aelteste)}
		/>
	{:else if gezeigte?.art === 'hinweis'}
		{const hinweis = $derived(gezeigte.hinweis)}
		{const getraenk = $derived(GETRAENKE[hinweis.getraenk])}
		{const istVerunglueckt = $derived(hinweis.art === 'verunglueckt')}
		<Sprechblase
			titel={hinweis.art === 'verunglueckt' ? 'Nochmal?' : auffaelligsatz(hinweis.richtung)}
			text={istVerunglueckt ? `Dein ${getraenk} ging schief` : getraenk}
			{spalte}
			schmal
			href={nachfrageadresse(person.kuerzel, hinweis.shotId)}
		/>
	{:else if gezeigte?.art === 'zeugnis'}
		{const {
			bagId: packungId,
			bean: bohne,
			isComplete: istVollstaendig
		} = $derived(gezeigte.zeugnis)}
		<Sprechblase
			titel={istVollstaendig ? `Bleibt’s bei ${bohne}?` : `Wie war ${bohne}?`}
			{spalte}
			schmal
			href="/zeugnis/{packungId}?person={person.kuerzel}"
		/>
	{/if}
{/snippet}

{#snippet umriss()}
	<svg class="umriss" viewBox="0 0 220 236" aria-hidden="true">
		<ellipse cx="110" cy="128" rx="82" ry="96" stroke-dasharray="8 20" />
		<path d="M82 104a28 28 0 1 1 42 24q-14 9 -14 26M110 180v0.1" />
	</svg>
{/snippet}

<style>
	.szene,
	.wach {
		display: grid;
		min-width: 0;
	}

	.wach {
		--schild: clamp(3rem, 2.3rem + 2.8vw, 4.5rem);
		position: relative;
		isolation: isolate;
	}

	.wach[inert] :global(.figur) {
		visibility: hidden;
	}

	.abgang {
		position: absolute;
		inset: 0;
		z-index: -1;
		overflow: clip;
		pointer-events: none;
	}

	.start {
		display: grid;
		grid-template-rows: auto 1fr;
		place-self: stretch;
		min-width: 0;
		gap: 1.5rem;
	}

	.start.gewaehlt {
		gap: 0.75rem;
	}

	header {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem clamp(1rem, 0.2rem + 3.3vw, 3rem);
	}

	@media (width < 700px) {
		.start:not(.gewaehlt) h1 {
			flex-basis: 100%;
		}
	}

	.leute {
		--hoehe: clamp(8rem, min(42vw, 34dvh), 20rem);
		position: relative;
		display: grid;
		grid-template-columns: 1fr 1fr;
		align-items: end;
		justify-items: center;
		margin-bottom: calc(-1.5rem - var(--schild));
	}

	.gewaehlt .leute {
		--hoehe: clamp(8rem, min(44vw, 25dvh), 16rem);
		grid-template-columns: 1fr;
	}

	.gewaehlt.eng .leute {
		--hoehe: clamp(7rem, min(40vw, 17dvh), 13rem);
	}

	.tresen {
		padding-top: calc(var(--schild) - 0.75rem);
	}

	@media (width < 700px) {
		.platz-fuer-blasen {
			height: 7.5rem;
		}
	}

	.mensch {
		display: grid;
		grid-template-rows: var(--hoehe) var(--schild);
		justify-items: center;
		align-items: center;
		padding: 0;
		border: 0;
		border-radius: 2rem;
		background: none;
		color: var(--auf-boden);
		font: 700 clamp(1.625rem, 1.2rem + 1.7vw, 2.75rem) / 1 var(--kopf);
		text-decoration: none;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		& > :global(svg) {
			height: 100%;
		}
	}

	.umriss {
		fill: none;
		stroke: var(--tinte);
		stroke-width: 11;
		stroke-linecap: round;
		stroke-linejoin: round;
		pointer-events: none;

		& path {
			stroke-width: 15;
		}
	}

	.hinweis {
		padding-top: clamp(1.75rem, 1.4rem + 1.4vw, 2.5rem);
		text-wrap: balance;
	}

	.ansage {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem 1.5rem;
		padding-top: clamp(2.5rem, 1.75rem + 3.2vw, 5.25rem);
	}

	.zeile {
		display: flex;
		flex: 1 1 16rem;
		align-items: center;
		gap: 0.375em;
		min-height: 3rem;
		color: inherit;
		text-decoration: none;
		text-wrap: balance;

		&:focus-visible {
			outline-color: currentColor;
			outline-offset: 0;
		}
	}

	.bohnen {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-left: auto;
	}

	@media (width < 700px) {
		.bohnen {
			flex: 1 0 100%;
			justify-content: space-between;
		}
	}

	.mit-symbol {
		display: flex;
		align-items: center;
		gap: 0.375em;
	}

	.rezepte {
		padding: 0.5rem 1.375rem 0.625rem;
		border-radius: 3rem;
		background: var(--tafel);
		color: var(--auf-tafel);
		font-size: clamp(1.25rem, 1.05rem + 0.8vw, 1.875rem);
	}
</style>
