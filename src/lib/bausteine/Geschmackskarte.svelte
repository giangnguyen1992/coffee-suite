<script lang="ts">
	import type { Snippet } from 'svelte';
	import { on } from 'svelte/events';
	import { nachbar } from '#lib/geschmackssaetze.ts';
	import {
		auseinanderruecken,
		namenVerteilen,
		ortVon,
		punktkasten,
		type Kasten,
		type Masse,
		type Seite
	} from '#lib/kartenlage.ts';
	import { flaechenZeichnen } from '#lib/lieblingsflaeche.ts';
	import type { Kaufurteil, Stelle } from '#lib/server/geschmack/index.ts';
	import type { Punkt } from '#lib/zeugnisweg.svelte.ts';
	import Geschmackspunkt from './Geschmackspunkt.svelte';
	import Lieblingsecken from './Lieblingsecken.svelte';

	type Bohne = {
		bohneId: number;
		bohne: string;
		stelle: Stelle;
		kaufurteil: Kaufurteil;
		farbe?: string | null;
		istBlass?: boolean;
	};
	type Props = {
		bohnen: Bohne[];
		ueber?: Stelle;
		gewaehlt?: number;
		eigene?: { kuerzel: string; lieblingsecken: number[][] };
		antippen: (zeiger: Punkt, naechste: number | undefined) => void;
		children?: Snippet;
	};

	let { bohnen, ueber, gewaehlt, eigene, antippen, children }: Props = $props();

	const HOECHSTENS_MIT_NAMEN = 8;
	const HOECHSTENS_GROSS = 12;
	const HOECHSTENS_MITTEL = 45;
	const VERGROESSERT = 1.5;
	const REICHWEITE = 36;
	const NAME_IN_EM = { hoechstens: 9, hoch: 1.1, luft: 0.25 };

	let feld: HTMLElement;
	let masse = $state.raw<Masse>();

	const nahe = $derived(ueber && nachbar(ueber, bohnen));
	const orte = $derived.by(() => {
		const gemessene = masse;
		if (!gemessene) return [];
		const echte = bohnen.map(({ stelle }) => ortVon(stelle, gemessene));
		return eigene ? auseinanderruecken(echte, gemessene) : echte;
	});
	const flaechen = $derived.by(() => {
		if (!masse || !eigene) return [];
		const mitOrt = bohnen.flatMap((bohne, i) => ({ ...bohne, ort: orte[i] ?? { x: 0, y: 0 } }));
		return flaechenZeichnen(eigene.lieblingsecken, mitOrt, masse);
	});
	const namen = $derived.by(() => {
		const messer = masse && document.createElement('canvas').getContext('2d');
		if (!masse || !messer) return new Map<number, Seite | null>();
		const { punkt, schrift, karte, achsen } = masse;
		messer.font = schrift;
		const em = parseFloat(/[\d.]+px/.exec(messer.font)?.[0] ?? '16');
		const benannte = bohnen.flatMap(({ bohneId, bohne, stelle }, i) => {
			const ort = orte[i];
			const istGewaehlt = bohneId === gewaehlt;
			if (!ort || !(istGewaehlt || bohnen.length <= HOECHSTENS_MIT_NAMEN)) return [];
			const breite = messer.measureText(bohne).width + 2 * NAME_IN_EM.luft * em;
			return {
				bohneId,
				ort,
				anteil: stelle.fruchtig,
				breite: Math.min(breite, NAME_IN_EM.hoechstens * em),
				hoehe: NAME_IN_EM.hoch * em,
				punkt: istGewaehlt ? punkt * VERGROESSERT : punkt
			};
		});
		const benannteOrte = benannte.map(({ ort }) => ort);
		const uebrige = orte.filter((ort) => !benannteOrte.includes(ort));
		const seiten = namenVerteilen(benannte, {
			gewaehlter: benannte.findIndex(({ bohneId }) => bohneId === gewaehlt),
			hindernisse: [
				...achsen,
				...flaechen.flatMap(({ schild }) => schild ?? []),
				...uebrige.map((ort) => punktkasten(ort, punkt))
			],
			karte
		});
		return new Map(benannte.map(({ bohneId }, i) => [bohneId, seiten[i] ?? null]));
	});

	$effect(messen);

	function messen() {
		void bohnen.length;
		const waechter = new ResizeObserver(ausmessen);
		waechter.observe(feld);
		const abmelden = on(document.fonts, 'loadingdone', ausmessen);
		return () => {
			waechter.disconnect();
			abmelden();
		};
	}

	function ausmessen() {
		const rahmen = feld.getBoundingClientRect();
		const { offsetWidth: breite, offsetHeight: hoehe, parentElement: karte } = feld;
		const verkleinert = rahmen.width / breite;
		if (!karte || !verkleinert) return;
		const kastenVon = (element: Element): Kasten => {
			const { left, top, right, bottom } = element.getBoundingClientRect();
			return {
				links: (left - rahmen.left) / verkleinert,
				oben: (top - rahmen.top) / verkleinert,
				rechts: (right - rahmen.left) / verkleinert,
				unten: (bottom - rahmen.top) / verkleinert
			};
		};
		masse = {
			breite,
			hoehe,
			punkt: feld.querySelector<HTMLElement>('.punkt')?.offsetWidth ?? 0,
			schrift: getComputedStyle(feld).font,
			karte: kastenVon(karte),
			achsen: [...karte.querySelectorAll('.achse')].map(kastenVon)
		};
	}

	function naechsteBei(x: number, y: number): number | undefined {
		const { left, top } = feld.getBoundingClientRect();
		const entfernt = orte.map((ort) => Math.hypot(ort.x + left - x, ort.y + top - y));
		const kleinste = Math.min(...entfernt);
		return kleinste <= REICHWEITE ? bohnen[entfernt.indexOf(kleinste)]?.bohneId : undefined;
	}

	function aufTippHoeren(karte: HTMLElement) {
		return on(karte, 'click', ({ target, clientX: x, clientY: y }) => {
			const trifftFigur = target instanceof Element && target.closest('button');
			if (!trifftFigur) antippen({ x, y }, naechsteBei(x, y));
		});
	}

	function versatz(i: number, stelle: Stelle): string {
		const ort = orte[i];
		if (!masse || !ort) return '0 0';
		const { x, y } = ortVon(stelle, masse);
		return `${(ort.x - x).toFixed(1)}px ${(ort.y - y).toFixed(1)}px`;
	}
</script>

<div
	class={['geschmackskarte', { eigene }]}
	role="group"
	aria-label="Geschmackskarte"
	data-ziel="karte"
	{@attach aufTippHoeren}
>
	<div class="flaeche"></div>
	<span class="achse links">
		<svg viewBox="0 0 64 64" aria-hidden="true">
			<rect x="8" y="12" width="48" height="40" rx="6" fill="#6d2f1c" />
			<path d="M24 12V52M40 12V52M8 32H56" stroke="#a65a30" stroke-width="4" />
		</svg>
		<span>schokoladig,<br />nussig</span>
	</span>
	<span class="achse rechts">
		<svg viewBox="0 0 64 64" aria-hidden="true">
			<path
				d="M32 60C12 46 8 32 14 24C20 17 28 20 32 24C36 20 44 17 50 24C56 32 52 46 32 60Z"
				fill="#ee2f6b"
			/>
			<path d="M32 26Q20 20 18 10Q30 10 32 20Q34 10 46 10Q44 20 32 26Z" fill="#2fae72" />
			<path
				d="M24 34v0.1M40 34v0.1M32 42v0.1"
				stroke="#ffd53d"
				stroke-width="5"
				stroke-linecap="round"
			/>
		</svg>
		<span>fruchtig,<br />blumig</span>
	</span>
	<span class="achse kraeftig">
		<svg viewBox="0 0 64 64" aria-hidden="true">
			<path
				d="M38 4L12 36H28L22 60L52 26H34Z"
				fill="#ffd53d"
				stroke="#1c1340"
				stroke-width="4"
				stroke-linejoin="round"
			/>
		</svg>
		<span>kräftig</span>
	</span>
	<span class="achse mild">
		<svg viewBox="0 0 64 64" aria-hidden="true">
			<path
				d="M16 48A13 13 0 0 1 18 22A17 17 0 0 1 48 25A12 12 0 0 1 50 48Z"
				fill="#fff"
				stroke="#8fb7e8"
				stroke-width="4"
			/>
		</svg>
		<span>mild</span>
	</span>
	<div
		class={[
			'feld',
			{ viele: bohnen.length > HOECHSTENS_GROSS, sehrviele: bohnen.length > HOECHSTENS_MITTEL }
		]}
		{@attach (element: HTMLElement) => {
			feld = element;
		}}
	>
		{#if masse && eigene}
			<Lieblingsecken {flaechen} {masse} kuerzel={eigene.kuerzel} ecken={eigene.lieblingsecken} />
		{/if}
		{#each bohnen as bohne, i (bohne.bohneId)}
			{const { bohneId, stelle, kaufurteil, farbe, istBlass } = $derived(bohne)}
			{const seite = $derived(namen.get(bohneId))}
			<span
				class={[
					'punkt',
					{
						vorn: kaufurteil === 'immer-wieder',
						gross: nahe === bohne || gewaehlt === bohneId,
						gewaehlt: gewaehlt === bohneId,
						blass: istBlass
					}
				]}
				style:--x={stelle.fruchtig}
				style:--y={stelle.kraeftig}
				style:translate={versatz(i, stelle)}
			>
				<span class="bild"><Geschmackspunkt {kaufurteil} {farbe} /></span>
				{#if seite}<b class={seite}>{bohne.bohne}</b>{/if}
			</span>
		{/each}
		{@render children?.()}
	</div>
</div>

<style>
	.geschmackskarte {
		position: relative;
		min-height: 0;
		border-radius: clamp(1.5rem, 1.2rem + 1.2vw, 2.25rem);
		background: var(--tafel);
		color: var(--auf-tafel);
		cursor: pointer;
		touch-action: manipulation;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
	}

	.flaeche {
		position: absolute;
		inset: 0;
		border-radius: inherit;
		background:
			linear-gradient(0deg, light-dark(#ffffffb0, #2c35a855), #0000 45%),
			linear-gradient(
				90deg,
				light-dark(#d9a786, #5a2f33),
				light-dark(#fff0dd, #1a1f68) 46%,
				light-dark(#ffb3c6, #6a2560)
			);

		&::after {
			content: '';
			position: absolute;
			inset: 0;
			background:
				linear-gradient(currentColor, currentColor) 50% / 100% 0.125rem no-repeat,
				linear-gradient(currentColor, currentColor) 50% / 0.125rem 100% no-repeat;
			opacity: 0.13;
		}
	}

	.achse {
		position: absolute;
		display: grid;
		justify-items: center;
		gap: 0.125rem;
		font: 700 clamp(0.875rem, 0.65rem + 0.9vw, 1.4375rem) / 1.05 var(--kopf);
		text-align: center;

		& svg {
			width: 1.9em;
		}
	}

	.eigene .achse span {
		position: relative;
		z-index: 2;
		text-shadow:
			0 0 0.0625rem var(--tafel),
			0 0 0.125rem var(--tafel);
	}

	.links,
	.rechts {
		inset-block: 0;
		height: fit-content;
		margin-block: auto;
	}

	.links {
		left: 0.5rem;
	}

	.rechts {
		right: 0.5rem;
	}

	.achse:is(.kraeftig, .mild) {
		inset-inline: 0;
		grid-auto-flow: column;
		align-items: center;
		width: fit-content;
		margin-inline: auto;
		gap: 0.375rem;
	}

	.kraeftig {
		top: 0.375rem;
	}

	.mild {
		bottom: 0.25rem;
	}

	.feld {
		--gross: clamp(1.125rem, 1rem + 0.7vw, 1.8125rem);
		position: absolute;
		inset: clamp(3.75rem, 3.3rem + 1.8vw, 5.5rem) clamp(1.75rem, 1.4rem + 1.4vw, 2.875rem)
			clamp(2rem, 1.6rem + 1.7vw, 3.375rem);
		container-type: size;
		font: 700 clamp(0.8125rem, 0.7rem + 0.45vw, 1.125rem) / 1.1 var(--text);
	}

	.viele {
		--gross: clamp(0.9375rem, 0.85rem + 0.5vw, 1.4375rem);
	}

	.sehrviele {
		--gross: clamp(0.6875rem, 0.6rem + 0.5vw, 1.125rem);
	}

	.punkt {
		position: absolute;
		left: calc(var(--x) * 100%);
		bottom: calc(var(--y) * 100%);
		display: block;
		width: var(--gross);
		margin: 0 0 calc(var(--gross) * -0.65) calc(var(--gross) * -0.5);

		& b {
			position: absolute;
			left: 50%;
			max-width: 9em;
			padding-inline: 0.25em;
			overflow: hidden;
			border-radius: 0.5em;
			text-overflow: ellipsis;
			text-shadow:
				0 0 0.25rem var(--tafel),
				0 0 0.25rem var(--tafel),
				0 0 0.5rem var(--tafel);
			white-space: nowrap;
			translate: calc(var(--x) * -100%);
		}
	}

	.bild {
		display: block;
		opacity: 0.85;
	}

	.unten {
		top: calc(100% + 1px);
	}

	.oben {
		bottom: calc(100% + 1px);
	}

	.vorn {
		z-index: 1;
	}

	.blass {
		opacity: 0.16;
	}

	.gross {
		z-index: 2;

		& .bild {
			scale: 1.5;
			opacity: 1;
		}
	}

	.gewaehlt {
		--ueberstand: calc(100% + var(--gross) * 0.325 + 1px);
		z-index: 3;

		& b {
			background: var(--tafel);
		}

		& .unten {
			top: var(--ueberstand);
		}

		& .oben {
			bottom: var(--ueberstand);
		}
	}
</style>
