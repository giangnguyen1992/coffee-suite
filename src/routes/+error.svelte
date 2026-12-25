<script lang="ts">
	import { page } from '$app/state';
	import Knopf from '#lib/bausteine/Knopf.svelte';
	import Patzer from '#lib/bausteine/Patzer.svelte';
	import ServerFehler from '#lib/bausteine/ServerFehler.svelte';
	import { neuLaden } from '#lib/gesperrt.ts';
</script>

{#if page.status === 401}
	<div {@attach () => void neuLaden()}></div>
{:else if page.status >= 500}
	<ServerFehler />
{:else}
	<Patzer art="loeffel" titel="Diese Seite gibt es nicht" text="Vielleicht ist der Link alt.">
		<Knopf href="/">Zum Start</Knopf>
	</Patzer>
{/if}
