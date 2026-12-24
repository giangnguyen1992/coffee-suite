<script module lang="ts">
	const MAUL =
		'M48 184L52 172L58 166L68 160L83 157L98 155L124 155L149 156L174 156L199 155L224 154L250 150L275 146L300 141L325 135L350 129L376 123L401 119L426 116L451 115L476 117L502 122L517 127L532 134L542 143L548 150L552 164L552 164L548 180L542 191L532 204L517 218L502 230L476 246L451 259L426 270L401 280L376 289L350 297L325 305L300 311L275 316L250 319L224 319L199 317L174 310L149 299L124 284L98 264L83 248L68 229L58 214L52 201L48 184Z';
	const ZAEHNE_OBEN =
		'M76 163L96 162L116 163L136 164L156 165L156 229L136 224L116 217L96 208L76 199ZM168 166L188 166L208 165L228 164L248 162L248 235L228 236L208 236L188 235L168 232ZM260 160L280 156L300 152L320 147L340 142L340 216L320 221L300 226L280 230L260 233ZM352 139L372 135L392 131L412 128L432 125L432 192L412 196L392 202L372 207L352 213ZM444 125L464 125L484 126L504 129L524 135L524 171L504 175L484 180L464 184L444 189Z';
	const ZAEHNE_UNTEN =
		'M76 199L96 208L116 217L136 224L156 229L156 293L136 283L116 270L96 254L76 234ZM168 232L188 235L208 236L228 236L248 235L248 308L228 309L208 307L188 304L168 298ZM260 233L280 230L300 226L320 221L340 216L340 290L320 295L300 300L280 304L260 307ZM352 213L372 207L392 202L412 196L432 192L432 258L412 265L392 273L372 280L352 286ZM444 189L464 184L484 180L504 175L524 171L524 206L504 221L484 233L464 244L444 253Z';
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';

	type Art = 'zu' | 'kaut' | 'loeffel' | 'stecker';

	let { art }: { art: Art } = $props();

	const ARTEN: Record<Art, { patzt: boolean; beiwerk?: Snippet }> = {
		zu: { patzt: false },
		kaut: { patzt: false, beiwerk: kruemel },
		loeffel: { patzt: true, beiwerk: loeffel },
		stecker: { patzt: true, beiwerk: stecker }
	};
	const { patzt, beiwerk } = $derived(ARTEN[art]);
</script>

<svg class={['bohnzo', art, { patzt }]} viewBox="-20 -30 644 420" aria-hidden="true">
	<g class="koerper">
		<path
			fill="#ee2f6b"
			d="M12 214C6 112 128 62 296 62C466 62 596 104 590 204C584 312 452 366 292 366C132 366 18 316 12 214Z"
		/>
		<path
			fill="#c0144f"
			d="M590 204C584 312 452 366 292 366C230 366 172 358 126 342C330 352 520 300 566 142C582 160 591 181 590 204Z"
		/>
		<circle class="backe links" cx="58" cy="250" r="62" fill="#ee2f6b" />
		<circle class="backe rechts" cx="540" cy="238" r="62" fill="#c0144f" />
		<g class="augen">
			<circle cx="212" cy="66" r="51.5" fill="#fff" stroke="#ee2f6b" stroke-width="13" />
			<circle class="pupille" cx={patzt ? 226 : 228} cy={patzt ? 86 : 76} r="19" fill="#1c1340" />
			<circle cx="352" cy="54" r="64.5" fill="#fff" stroke="#ee2f6b" stroke-width="13" />
			<circle class="pupille" cx={patzt ? 330 : 332} cy={patzt ? 78 : 68} r="22" fill="#1c1340" />
		</g>
		<g fill="#1c1340" stroke="#1c1340" stroke-width="6">
			<path class="oben" d={MAUL} />
			<path class="unten" d={MAUL} />
		</g>
		{#if art === 'kaut'}
			<g class="bohne">
				<ellipse rx="30" ry="40" fill="#a34a24" />
				<path
					d="M5 -38C-14 -18 14 10 -4 38"
					fill="none"
					stroke="#5f2410"
					stroke-width="8"
					stroke-linecap="round"
				/>
			</g>
		{/if}
		<g fill="#fff6ea" stroke="#fff6ea" stroke-width="5" stroke-linejoin="round">
			<path class="oben" d={ZAEHNE_OBEN} />
			<path class="unten" d={ZAEHNE_UNTEN} />
		</g>
		{@render beiwerk?.()}
	</g>
</svg>

{#snippet loeffel()}
	<g class="ding">
		<g transform="translate(296 236) rotate(7) scale(1.12)" stroke-linecap="round">
			<path d="M0 40V-66" stroke="#8f9ac4" stroke-width="24" />
			<path d="M-6 30V-62" stroke="#fff" stroke-width="6" opacity=".6" />
			<ellipse cy="62" rx="44" ry="50" fill="#8f9ac4" />
			<ellipse cx="-3" cy="58" rx="31" ry="37" fill="#c3cbe6" />
		</g>
	</g>
{/snippet}

{#snippet stecker()}
	<g class="ding" stroke-linecap="round" stroke-linejoin="round">
		<path
			class="kabel"
			d="M350 246C452 262 512 310 486 366S560 440 690 412"
			fill="none"
			stroke-width="24"
		/>
		<g transform="translate(280 234) rotate(8) scale(1.5)">
			<path d="M-74 -19H-34M-74 19H-34" stroke="#c3cbe6" stroke-width="13" />
			<path
				d="M-36 -46H12Q52 -40 54 0Q52 40 12 46H-36Z"
				fill="#ffd53d"
				stroke="#1c1340"
				stroke-width="6"
			/>
			<path d="M-14 -22V22M4 -22V22" stroke="#d9a800" stroke-width="7" />
		</g>
	</g>
{/snippet}

{#snippet kruemel()}
	<g class="kruemel" fill="#a34a24">
		<circle cx="190" cy="300" r="8" />
		<circle cx="300" cy="322" r="10" />
		<circle cx="420" cy="296" r="7" />
	</g>
{/snippet}

<style>
	.bohnzo {
		display: block;
		width: 100%;
		overflow: visible;
	}

	.koerper {
		transform-origin: 302px 340px;
	}

	.backe {
		transform-box: fill-box;
		transform-origin: 50% 50%;
		transform: scale(0.4);
	}

	.kaut .backe {
		transform: scale(1.08);
	}

	.bohne,
	.kruemel circle {
		opacity: 0;
	}

	.loeffel {
		& .oben {
			transform: translateY(-34px);
		}
		& .unten {
			transform: translateY(44px);
		}
		& .augen {
			transform: translateY(-26px);
		}
	}

	.stecker {
		& .oben {
			transform: translateY(-30px);
		}
		& .unten {
			transform: translateY(40px);
		}
		& .augen {
			transform: translateY(-22px);
		}
	}

	.kabel {
		stroke: var(--tinte);
	}

	.ding {
		transform-origin: 292px 232px;
	}

	@media (prefers-reduced-motion: no-preference) {
		.kaut {
			& .koerper {
				animation: kauen 1.8s infinite;
			}
			& .oben {
				animation: oberkiefer 1.8s infinite;
			}
			& .unten {
				animation: unterkiefer 1.8s infinite;
			}
			& .augen {
				animation: augen 1.8s infinite;
			}
			& .pupille {
				animation: blick 1.8s infinite;
			}
			& .links {
				animation: linke-backe 1.8s infinite;
			}
			& .rechts {
				animation: rechte-backe 1.8s infinite;
			}
			& .bohne {
				animation: flug 1.8s infinite;
			}
			& .kruemel circle {
				animation: kruemeln 1.8s infinite;
			}
			& .kruemel circle:first-child {
				--weg: -46px;
			}
			& .kruemel circle:last-child {
				--weg: 52px;
			}
		}

		.patzt {
			& .koerper {
				animation: wuergen 5.2s 0.5s infinite;
			}
			& .ding {
				animation: wackeln 5.2s 0.5s infinite;
			}
			& .pupille {
				animation: hilfe 5.2s 0.5s infinite;
			}
		}
	}

	@keyframes kauen {
		0%,
		4%,
		100% {
			transform: none;
		}
		16%,
		25% {
			transform: scale(0.98, 1.04);
		}
		32% {
			transform: scale(1.05, 0.92);
		}
		40%,
		72% {
			transform: rotate(-1.4deg);
		}
		56% {
			transform: rotate(1.4deg);
		}
		88% {
			transform: rotate(1deg);
		}
	}

	@keyframes oberkiefer {
		0%,
		4%,
		31%,
		48%,
		64%,
		80%,
		96%,
		100% {
			transform: none;
		}
		14%,
		25% {
			transform: translateY(-34px);
		}
		40%,
		56%,
		72%,
		88% {
			transform: translate(5px, -9px);
		}
	}

	@keyframes unterkiefer {
		0%,
		4%,
		31%,
		96%,
		100% {
			transform: none;
		}
		14%,
		25% {
			transform: translateY(42px);
		}
		40%,
		72% {
			transform: translate(-13px, 11px);
		}
		48%,
		80% {
			transform: translate(-4px, 0);
		}
		56% {
			transform: translate(12px, 11px);
		}
		64% {
			transform: translate(4px, 0);
		}
		88% {
			transform: translate(10px, 9px);
		}
	}

	@keyframes augen {
		0%,
		4%,
		38%,
		100% {
			transform: none;
		}
		14%,
		25% {
			transform: translateY(-26px);
		}
		31% {
			transform: translateY(5px);
		}
	}

	@keyframes blick {
		0%,
		14%,
		100% {
			transform: translate(12px, -22px);
		}
		26% {
			transform: translate(0, 6px);
		}
		34%,
		90% {
			transform: none;
		}
	}

	@keyframes linke-backe {
		0%,
		30%,
		52%,
		64%,
		90%,
		100% {
			transform: scale(0.4);
		}
		40%,
		74% {
			transform: scale(1.08);
		}
	}

	@keyframes rechte-backe {
		0%,
		48%,
		68%,
		100% {
			transform: scale(0.4);
		}
		57%,
		88% {
			transform: scale(1.08);
		}
	}

	@keyframes flug {
		0% {
			transform: translate(690px, 40px) rotate(0);
			opacity: 1;
		}
		13% {
			transform: translate(500px, -110px) rotate(200deg);
			animation-timing-function: ease-in;
		}
		27% {
			transform: translate(300px, 226px) rotate(400deg) scale(0.8);
			opacity: 1;
		}
		29%,
		99% {
			transform: translate(300px, 226px) scale(0.4);
			opacity: 0;
		}
		100% {
			transform: translate(690px, 40px);
			opacity: 0;
		}
	}

	@keyframes kruemeln {
		0%,
		30% {
			transform: none;
			opacity: 0;
		}
		31% {
			transform: none;
			opacity: 1;
		}
		46%,
		100% {
			transform: translate(var(--weg, 4px), 90px) scale(0.5);
			opacity: 0;
		}
	}

	@keyframes wuergen {
		0%,
		18%,
		100% {
			transform: none;
		}
		3% {
			transform: scale(1.06, 0.9);
		}
		6% {
			transform: scale(0.95, 1.08) rotate(-2deg);
		}
		9% {
			transform: scale(1.05, 0.92);
		}
		12% {
			transform: scale(0.97, 1.05) rotate(2deg);
		}
	}

	@keyframes wackeln {
		0%,
		20%,
		100% {
			transform: none;
		}
		4%,
		12% {
			transform: rotate(-5deg);
		}
		8%,
		16% {
			transform: rotate(4deg);
		}
	}

	@keyframes hilfe {
		0%,
		14%,
		58%,
		100% {
			transform: none;
		}
		20%,
		52% {
			transform: translate(-14px, -20px);
		}
	}
</style>
