<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		grund: Snippet;
		children?: Snippet;
		band?: Snippet;
		schmal?: boolean;
		klebt?: boolean;
	};

	let { grund, children, band, schmal = false, klebt = false }: Props = $props();

	let bandhoehe = $state(0);

	$effect(platzZumRollenHalten);

	function platzZumRollenHalten() {
		if (!klebt) return;
		const { style } = document.documentElement;
		style.setProperty('--bandhoehe', `${bandhoehe}px`);
		return () => style.removeProperty('--bandhoehe');
	}
</script>

<div class={['buehne', { klebt }]}>
	<div class="grund">{@render grund()}</div>
	<div class={['theke', { schmal }]}>{@render children?.()}</div>
	<div class="band" bind:offsetHeight={bandhoehe}>
		<svg
			class="guss"
			viewBox="0 0 1800 110"
			preserveAspectRatio="xMidYMin slice"
			aria-hidden="true"
		>
			<path
				d="M-20 -4V22V34a15.7904919594482 15.7904919594482 0 0 0 31.5809839188964 0V20a9 9 0 0 1 9 -9h29a9 9 0 0 1 9 9V28a26.1584993089356 26.1584993089356 0 0 0 52.3169986178712 0V20a9 9 0 0 1 9 -9h59a9 9 0 0 1 9 9V36a26.133501044071046 26.133501044071046 0 0 0 52.26700208814209 0V20a9 9 0 0 1 9 -9h54a9 9 0 0 1 9 9V35a13.694156363929695 13.694156363929695 0 0 0 27.38831272785939 0V20a9 9 0 0 1 9 -9h80a9 9 0 0 1 9 9V35a16.312892740738064 16.312892740738064 0 0 0 32.62578548147613 0V20a9 9 0 0 1 9 -9h72a9 9 0 0 1 9 9V38a22.62419293104866 22.62419293104866 0 0 0 45.24838586209732 0V20a9 9 0 0 1 9 -9h51a9 9 0 0 1 9 9V46a18.804810831698035 18.804810831698035 0 0 0 37.60962166339607 0V20a9 9 0 0 1 9 -9h61a9 9 0 0 1 9 9V29a17.570685217422753 17.570685217422753 0 0 0 35.141370434845506 0V20a9 9 0 0 1 9 -9h49a9 9 0 0 1 9 9V54a20.61489095986583 20.61489095986583 0 0 0 41.22978191973166 0V20a9 9 0 0 1 9 -9h30a9 9 0 0 1 9 9V37a25.28138030380075 25.28138030380075 0 0 0 50.5627606076015 0V20a9 9 0 0 1 9 -9h28a9 9 0 0 1 9 9V54a14.714660828800248 14.714660828800248 0 0 0 29.429321657600497 0V20a9 9 0 0 1 9 -9h38a9 9 0 0 1 9 9V37a21.947828378969724 21.947828378969724 0 0 0 43.89565675793945 0V20a9 9 0 0 1 9 -9h51a9 9 0 0 1 9 9V32a17.738649770030122 17.738649770030122 0 0 0 35.477299540060244 0V20a9 9 0 0 1 9 -9h63a9 9 0 0 1 9 9V34a26.47432819124047 26.47432819124047 0 0 0 52.94865638248094 0V20a9 9 0 0 1 9 -9h75a9 9 0 0 1 9 9V57a20.772913010685198 20.772913010685198 0 0 0 41.545826021370395 0V20a9 9 0 0 1 9 -9h59a9 9 0 0 1 9 9V28a22.060072477003594 22.060072477003594 0 0 0 44.12014495400719 0V20a9 9 0 0 1 9 -9h47a9 9 0 0 1 9 9V28a20.245039985163622 20.245039985163622 0 0 0 40.490079970327244 0V20a9 9 0 0 1 9 -9h65a9 9 0 0 1 9 9V56a18.343323184802813 18.343323184802813 0 0 0 36.686646369605626 0V20a9 9 0 0 1 9 -9h26a9 9 0 0 1 9 9V-4Z"
			/>
		</svg>
		<div class="ansage">{@render band?.()}</div>
	</div>
</div>

<style>
	.buehne {
		display: grid;
		grid-template-rows: 1fr auto auto;
	}

	.grund {
		display: grid;
		place-items: center;
		padding: 1.5rem var(--rand);
	}

	.theke {
		min-height: clamp(8rem, 4.5rem + 14.4vw, 16rem);
		padding: clamp(1.5rem, 1rem + 2vw, 2.5rem) var(--rand);
		background: var(--boden);
		color: var(--auf-boden);
	}

	.schmal {
		min-height: 0.6875rem;
		padding-block: 0;
	}

	.band {
		position: relative;
		display: grid;
		overflow: clip;
		min-height: clamp(5.5rem, 3.8rem + 7vw, 9.375rem);
		background: var(--band);
	}

	.guss {
		position: absolute;
		top: -1px;
		width: 100%;
		height: clamp(3.125rem, 2.3rem + 3.6vw, 5.125rem);
		overflow: visible;
		fill: var(--boden);
	}

	.ansage {
		position: relative;
		display: grid;
		align-content: end;
		padding: 0 var(--rand) clamp(0.875rem, 0.4rem + 1.9vw, 2.125rem);
		color: var(--auf-band);
		font-size: var(--groesse-knopf);
		font-weight: 700;
		line-height: 1.1;
	}

	@media (width < 700px) {
		.klebt .grund {
			padding-bottom: 0.75rem;
		}

		.klebt .ansage :global(.knopf) {
			--groesse-knopf: 1.25rem;
			min-height: 3rem;

			& :global(.bild) {
				padding-inline: 1.125rem;
			}
		}
	}

	@media (width >= 700px) and (height >= 40rem) {
		:global(html:has(.klebt)) {
			scroll-padding-bottom: calc(var(--bandhoehe) + 0.75rem);
		}

		.klebt {
			display: flex;
			flex-direction: column;

			& .grund {
				flex: 1 0 auto;
			}

			& .band {
				position: sticky;
				bottom: 0;
				z-index: 1;
				box-shadow: 0 1px var(--band);
			}
		}
	}
</style>
