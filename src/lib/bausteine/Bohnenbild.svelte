<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { FoundBean } from '#lib/server/beanCatalog/index.ts';
	import Tuete from './Tuete.svelte';

	type Props = { bohne: FoundBean; laden?: 'lazy' | 'zuerst'; children?: Snippet };

	let { bohne, laden, children }: Props = $props();

	let nichtLadbar = $state<string>();

	const bildadresse = $derived(
		bohne.imageChangedAt && `/bohnen/${bohne.id}/bild?v=${bohne.imageChangedAt.getTime()}`
	);
</script>

<span class="bild" style:background="var(--pastell-{bohne.pastelColor})">
	{#if bildadresse && bildadresse !== nichtLadbar}
		<img
			src={bildadresse}
			alt=""
			loading={laden === 'lazy' ? 'lazy' : undefined}
			fetchpriority={laden === 'zuerst' ? 'high' : undefined}
			onerror={() => (nichtLadbar = bildadresse)}
		/>
	{:else}
		<Tuete
			name={bohne.name}
			roesterei={bohne.roaster}
			roestgrad={bohne.roastLevel}
			schlaeft={bohne.state === 'finished'}
		/>
	{/if}
	{@render children?.()}
</span>

<style>
	.bild {
		position: relative;
		display: block;
		width: 100%;
		aspect-ratio: 4 / 5;
		border-radius: var(--bildecken);
	}

	img {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		border-radius: inherit;
		object-fit: cover;
	}

	@media (prefers-color-scheme: dark) {
		img {
			filter: brightness(0.9);
		}
	}
</style>
