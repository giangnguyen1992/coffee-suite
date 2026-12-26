<script lang="ts">
	import type { Regler } from '#lib/server/nachfrage.ts';

	type Props = {
		regler: Regler;
		istPur: boolean;
		wert: number | null;
		setzen: (stufe: number) => void;
	};
	type Worte = { links: string; rechts: string; stufen: [string, string, string, string, string] };

	let { regler, istPur, wert, setzen }: Props = $props();

	const PASST = 'passt so';
	const TITEL: Record<Regler, string> = { staerke: 'Stärke', geschmack: 'Geschmack' };
	const WORTE: Record<Regler, Record<'milch' | 'pur', Worte>> = {
		staerke: {
			milch: {
				links: 'geht in der Milch unter',
				rechts: 'erschlägt die Milch',
				stufen: [
					'geht völlig in der Milch unter',
					'geht in der Milch unter',
					PASST,
					'erschlägt die Milch',
					'erschlägt die Milch völlig'
				]
			},
			pur: {
				links: 'wässrig',
				rechts: 'zu kräftig',
				stufen: ['sehr wässrig', 'wässrig', PASST, 'zu kräftig', 'viel zu kräftig']
			}
		},
		geschmack: {
			milch: {
				links: 'spitz, säuerlich',
				rechts: 'herb, bitter',
				stufen: [
					'sehr spitz, säuerlich',
					'spitz, säuerlich',
					PASST,
					'herb, bitter',
					'sehr herb, bitter'
				]
			},
			pur: {
				links: 'sauer',
				rechts: 'bitter',
				stufen: ['sehr sauer', 'sauer', PASST, 'bitter', 'sehr bitter']
			}
		}
	};

	const uid = $props.id();
	const worte = $derived(WORTE[regler][istPur ? 'pur' : 'milch']);
</script>

<fieldset>
	<legend>{TITEL[regler]}</legend>
	<div class="feld">
		<div class="schiene" aria-hidden="true">
			<svg class={{ unbeantwortet: wert === null }} viewBox="0 0 38 50" style:--stelle={wert ?? 0}>
				<ellipse cx="19" cy="25" rx="17" ry="23" />
				<path d="M21 3C13 12 27 20 19 29S20 41 17 47" />
			</svg>
		</div>
		<div class="worte" aria-hidden="true">
			<span>{worte.links}</span>
			<span>{PASST}</span>
			<span>{worte.rechts}</span>
		</div>
		<div class="stufen">
			{#each worte.stufen as name, stelle (name)}
				{const stufe = $derived(stelle - 2)}
				<label>
					<input
						type="radio"
						name={uid}
						value={stufe}
						checked={stufe === wert}
						onchange={() => setzen(stufe)}
					/>
					<span>{name}</span>
				</label>
			{/each}
		</div>
	</div>
</fieldset>

<style>
	fieldset {
		min-width: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		padding: 0;
		font: 700 clamp(1.25rem, 1.1rem + 0.6vw, 1.75rem) / 1.1 var(--kopf);
	}

	.feld {
		--schritt: 20cqw;
		position: relative;
		container-type: inline-size;
	}

	.schiene {
		display: grid;
		place-items: center;
		height: clamp(2.75rem, 2.5rem + 1vw, 3.25rem);

		&::before {
			content: '';
			grid-area: 1 / 1;
			width: 80%;
			height: 0.5rem;
			border-radius: 0.25rem;
			background: var(--tinte);
			opacity: 0.4;
		}
	}

	svg {
		grid-area: 1 / 1;
		height: 100%;
		translate: calc(var(--stelle) * var(--schritt)) 0;
	}

	ellipse {
		fill: var(--kaffee);
		stroke: var(--neben);
		stroke-width: 3;
	}

	path {
		fill: none;
		stroke: color-mix(in oklab, var(--kaffee), #000 40%);
		stroke-width: 4;
		stroke-linecap: round;
	}

	.unbeantwortet {
		opacity: 0.45;
	}

	.worte {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		gap: 0.75rem;
		font-size: clamp(0.9375rem, 0.8rem + 0.6vw, 1.375rem);
		line-height: 1.15;

		& span:nth-child(2) {
			opacity: 0.8;
		}

		& span:last-child {
			text-align: right;
		}
	}

	.stufen {
		position: absolute;
		inset: 0;
		display: grid;
		grid-template-columns: repeat(5, 1fr);
	}

	label {
		position: relative;
		border-radius: 1rem;
		cursor: pointer;
		touch-action: manipulation;
		-webkit-tap-highlight-color: transparent;

		&:has(:focus-visible) {
			outline: 0.3125rem solid var(--tinte);
		}
	}

	input {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	label span {
		position: absolute;
		overflow: hidden;
		width: 1px;
		height: 1px;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	@media (prefers-reduced-motion: no-preference) {
		svg {
			transition: translate 0.18s ease-out;
		}
	}
</style>
