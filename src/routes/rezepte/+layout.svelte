<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { frischHalten } from '#lib/frischerStand.svelte.ts';
	import { rezeptthekeSetzen } from '#lib/rezeptweg.svelte.ts';
	import { beiRueckkehr } from '#lib/rueckkehr.svelte.ts';
	import { stand } from '#lib/theke.remote.ts';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	rezeptthekeSetzen({
		get theke() {
			return theke;
		}
	});

	const anfrage = stand();
	const kommtAusDemSpeicher = anfrage.ready;
	const angefragtUm = kommtAusDemSpeicher ? undefined : performance.now();
	const theke = frischHalten(anfrage, await anfrage);

	beiRueckkehr(() => void theke.auffrischen(), angefragtUm);

	afterNavigate(({ from }) => {
		if (kommtAusDemSpeicher && from?.route.id === '/') void theke.auffrischen();
	});
</script>

{#if theke}{@render children()}{/if}
