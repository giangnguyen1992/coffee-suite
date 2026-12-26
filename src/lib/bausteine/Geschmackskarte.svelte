<script lang="ts">
	import type { Snippet } from 'svelte';
	import { on } from 'svelte/events';
	import { nachbar } from '#lib/geschmackssaetze.ts';
	import type { Kaufurteil, Stelle } from '#lib/server/geschmack/index.ts';
	import type { Punkt } from '#lib/zeugnisweg.svelte.ts';

	type Bohne = { bohneId: number; bohne: string; stelle: Stelle; kaufurteil: Kaufurteil };
	type Props = {
		bohnen: Bohne[];
		ueber: Stelle | undefined;
		antippen: (zeiger: Punkt) => void;
		children: Snippet;
	};

	let { bohnen, ueber, antippen, children }: Props = $props();

	const HOECHSTENS_MIT_NAMEN = 8;

	const mitNamen = $derived(bohnen.length <= HOECHSTENS_MIT_NAMEN);
	const nahe = $derived(ueber && nachbar(ueber, bohnen));

	function hatEineDarunter({ stelle }: Bohne): boolean {
		return bohnen.some(({ stelle: andere }) => {
			const tiefer = stelle.kraeftig - andere.kraeftig;
			return tiefer > 0 && tiefer < 0.13 && Math.abs(stelle.fruchtig - andere.fruchtig) < 0.2;
		});
	}

	function aufTippHoeren(karte: HTMLElement) {
		return on(karte, 'click', ({ target, clientX, clientY }) => {
			const trifftFigur = target instanceof Element && target.closest('button');
			if (!trifftFigur) antippen({ x: clientX, y: clientY });
		});
	}
</script>

<div
	class="geschmackskarte"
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
		schokoladig,<br />nussig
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
		fruchtig,<br />blumig
	</span>
	<span class="achse oben">
		<svg viewBox="0 0 64 64" aria-hidden="true">
			<path
				d="M38 4L12 36H28L22 60L52 26H34Z"
				fill="#ffd53d"
				stroke="#1c1340"
				stroke-width="4"
				stroke-linejoin="round"
			/>
		</svg>
		kräftig
	</span>
	<span class="achse unten">
		<svg viewBox="0 0 64 64" aria-hidden="true">
			<path
				d="M16 48A13 13 0 0 1 18 22A17 17 0 0 1 48 25A12 12 0 0 1 50 48Z"
				fill="#fff"
				stroke="#8fb7e8"
				stroke-width="4"
			/>
		</svg>
		mild
	</span>
	<div class="feld">
		{#each bohnen as bohne (bohne.bohneId)}
			{const { stelle, kaufurteil } = $derived(bohne)}
			<span
				class={['punkt', kaufurteil, { nahe: nahe === bohne, hoch: hatEineDarunter(bohne) }]}
				style:--x={stelle.fruchtig}
				style:--y={stelle.kraeftig}
			>
				<svg viewBox="0 0 40 52" aria-hidden="true">
					{#if kaufurteil === 'nicht-nochmal'}
						<path class="rand" d="M9 15L31 37M31 15L9 37" />
						<path class="kreuz" d="M9 15L31 37M31 15L9 37" />
					{:else}
						<ellipse cx="20" cy="26" rx="17" ry="23" />
						<path d="M22 5C12 16 28 30 18 47" />
					{/if}
				</svg>
				{#if mitNamen}<b>{bohne.bohne}</b>{/if}
			</span>
		{/each}
		{@render children()}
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

	.links,
	.rechts {
		top: 50%;
		translate: 0 -50%;
	}

	.links {
		left: 0.5rem;
	}

	.rechts {
		right: 0.5rem;
	}

	.oben,
	.unten {
		left: 50%;
		grid-auto-flow: column;
		align-items: center;
		gap: 0.375rem;
		translate: -50% 0;
	}

	.oben {
		top: 0.375rem;
	}

	.unten {
		bottom: 0.25rem;
	}

	.feld {
		position: absolute;
		inset: clamp(3.75rem, 3.3rem + 1.8vw, 5.5rem) clamp(1.75rem, 1.4rem + 1.4vw, 2.875rem)
			clamp(2rem, 1.6rem + 1.7vw, 3.375rem);
		container-type: size;
	}

	.punkt {
		--gross: clamp(1.125rem, 1rem + 0.7vw, 1.8125rem);
		position: absolute;
		left: calc(var(--x) * 100%);
		bottom: calc(var(--y) * 100%);
		display: block;
		width: var(--gross);
		margin: 0 0 calc(var(--gross) * -0.65) calc(var(--gross) * -0.5);
		font: 700 clamp(0.8125rem, 0.7rem + 0.45vw, 1.125rem) / 1.1 var(--text);

		& svg {
			display: block;
			width: 100%;
			rotate: 24deg;
			opacity: 0.85;
		}

		& b {
			position: absolute;
			top: 100%;
			left: 50%;
			max-width: 8rem;
			overflow: hidden;
			text-overflow: ellipsis;
			text-shadow:
				0 0 0.25rem var(--tafel),
				0 0 0.25rem var(--tafel),
				0 0 0.5rem var(--tafel);
			white-space: nowrap;
			translate: calc(var(--x) * -100%);
		}
	}

	ellipse,
	path {
		stroke-width: 4;
		stroke-linecap: round;
	}

	.punkt :is(ellipse, path) {
		fill: none;
		stroke: var(--auf-tafel);
	}

	.immer-wieder {
		z-index: 1;

		& ellipse {
			fill: var(--haupt);
		}

		& :is(ellipse, path) {
			stroke: light-dark(#1c2796, #1c1340);
		}
	}

	.gern-mal {
		& svg {
			scale: 0.8;
		}

		& ellipse {
			fill: light-dark(#ff9d7e, #c65f49);
		}
	}

	.nicht-nochmal {
		& svg {
			rotate: none;
			scale: 0.72;
		}

		& .rand {
			stroke-width: 13;
		}

		& .kreuz {
			stroke: light-dark(#fff6ea, #10144f);
			stroke-width: 7;
		}
	}

	.hoch b {
		top: auto;
		bottom: 100%;
	}

	.nahe {
		z-index: 2;

		& svg {
			scale: 1.5;
			opacity: 1;
		}
	}
</style>
