<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { mahlgradAusText } from '#lib/mahlgradeingabe.ts';
	import Zahlfrage from './Zahlfrage.svelte';

	let props: Omit<
		ComponentProps<typeof Zahlfrage>,
		'titel' | 'feldname' | 'name' | 'lesen' | 'knopf'
	> = $props();
</script>

<Zahlfrage
	titel="Worauf steht die Mühle?"
	feldname="Mahlgrad"
	name="mahlgrad"
	lesen={mahlgradAusText}
	knopf="Eintragen"
	{...props}
/>
