<script lang="ts">
	import type { Component } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { MACKEN, type Figur, type Stimmung } from '#lib/figuren.ts';
	import Bohne from './figur/Bohne.svelte';
	import './figur/bohne.css';
	import Croissant from './figur/Croissant.svelte';
	import './figur/croissant.css';
	import { federn } from './figur/federn';
	import './figur/geruest.css';
	import Mokka from './figur/Mokka.svelte';
	import './figur/mokka.css';
	import Tasse from './figur/Tasse.svelte';
	import './figur/tasse.css';
	import Tropfen from './figur/Tropfen.svelte';
	import './figur/tropfen.css';

	type Props = {
		figur: Figur;
		stimmung?: Stimmung;
		gleit?: string;
		still?: boolean;
		klein?: boolean;
		geist?: boolean;
		macke?: string;
	};

	let {
		figur,
		stimmung = 'wartet',
		gleit,
		still = false,
		klein = false,
		geist = false,
		macke
	}: Props = $props();

	const ZEICHNUNGEN: Record<Figur, Component> = {
		bohne: Bohne,
		tasse: Tasse,
		mokka: Mokka,
		croissant: Croissant,
		tropfen: Tropfen
	};
	const PAUSE = { mindestens: 2600, hoechstens: 5800 };

	const Zeichnung = $derived(ZEICHNUNGEN[figur]);
	const ruht = $derived(still || klein || geist);
	const bewegt = $derived(!ruht && !prefersReducedMotion.current);

	let bild: SVGSVGElement;
	let gezeigt: Stimmung | undefined;
	let eigeneMacke = $state<string>();
	const gezeigteMacke = $derived(
		stimmung === 'wartet' && bewegt ? (macke ?? eigeneMacke) : undefined
	);

	$effect(stimmungZeigen);
	$effect(mackenMachen);

	function stimmungZeigen() {
		const nach = stimmung;
		if (gezeigt !== undefined && nach !== gezeigt && bewegt) federn(bild, nach);
		gezeigt = nach;
	}

	// Beim Warten macht die Figur alle paar Sekunden von selbst eine Macke, nie zweimal dieselbe hintereinander.
	function mackenMachen() {
		if (stimmung !== 'wartet' || !bewegt) return;
		const dauern = MACKEN[figur];
		let letzte: string | undefined;
		let uhr = setTimeout(anfangen, pause());

		function anfangen() {
			const freie = Object.keys(dauern).filter((name) => name !== letzte);
			letzte = freie[Math.floor(Math.random() * freie.length)];
			eigeneMacke = letzte;
			uhr = setTimeout(aufhoeren, letzte ? dauern[letzte] : 0);
		}

		function aufhoeren() {
			eigeneMacke = undefined;
			uhr = setTimeout(anfangen, pause());
		}

		return () => {
			clearTimeout(uhr);
			eigeneMacke = undefined;
		};
	}

	function pause(): number {
		return PAUSE.mindestens + Math.random() * (PAUSE.hoechstens - PAUSE.mindestens);
	}
</script>

<svg
	class={['figur', figur, { still: ruht, klein, geist }, gezeigteMacke && `macke-${gezeigteMacke}`]}
	viewBox="0 0 220 236"
	aria-hidden="true"
	data-stimmung={stimmung}
	data-gleit={gleit}
	{@attach (svg: SVGSVGElement) => {
		bild = svg;
	}}
>
	<g transform="translate(13.2 26) scale(0.88)"><Zeichnung /></g>
</svg>
