<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { dosisAusText } from '#lib/dosiseingabe.ts';
	import Zahlfrage from './Zahlfrage.svelte';

	let props: Omit<
		ComponentProps<typeof Zahlfrage>,
		'titel' | 'feldname' | 'name' | 'lesen' | 'knopf'
	> = $props();
</script>

<Zahlfrage
	titel="Wie viel Kaffee kommt rein?"
	feldname="Dosis in Gramm"
	name="dosis"
	lesen={dosisAusText}
	knopf="Speichern"
	{...props}
/>
