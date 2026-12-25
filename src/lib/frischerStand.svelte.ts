import { tick } from 'svelte';
import type { RemoteQuery } from '$app/server';
import { neuLadenWennGesperrt } from './gesperrt.ts';

export type FrischerStand<Stand extends { gelesenUm: number } = { gelesenUm: number }> = ReturnType<
	typeof frischHalten<Stand>
>;

export function frischHalten<Stand extends { gelesenUm: number }>(
	anfrage: RemoteQuery<Stand>,
	erster: Stand
) {
	let stand = $state.raw(erster);
	let istFrisch = $state(true);
	let beobachtet = $state(false);
	let uebernommenUm = performance.now();
	let istDa = true;
	let gesehener = erster;
	let begonnene = 0;
	let gescheiterte = 0;
	let angekommene = 0;

	$effect(() => () => {
		istDa = false;
	});
	$effect(beobachten);

	function beobachten() {
		if (beobachtet) uebernehmen();
	}

	function uebernehmen() {
		const neuer = anfrage.current;
		if (!istDa || !neuer) return;
		if (neuer !== gesehener) angekommene++;
		gesehener = neuer;
		if (neuer.gelesenUm <= stand.gelesenUm) return;
		const karte = document.activeElement?.closest<HTMLElement>('[data-bohne]')?.dataset.bohne;
		uebernommenUm = performance.now();
		stand = neuer;
		istFrisch = true;
		if (karte) void fokusAufKarteHalten(Number(karte));
	}

	async function mitFrischemStand<Antwort>(aufrufen: () => Promise<Antwort>): Promise<Antwort> {
		begonnene++;
		const vorher = stand;
		try {
			const antwort = await aufrufen();
			uebernehmen();
			return antwort;
		} catch (fehler) {
			gescheiterte++;
			if (stand === vorher) istFrisch = false;
			throw fehler;
		}
	}

	async function auffrischen(): Promise<void> {
		gesehener = anfrage.current ?? gesehener;
		try {
			const antwort = mitFrischemStand(() => anfrage.refresh());
			beobachtet = true;
			await antwort;
		} catch (fehler) {
			if (istDa) await neuLadenWennGesperrt(fehler);
		}
	}

	function abJetzt(): () => boolean {
		const vielleichtAeltere = begonnene - gescheiterte;
		return () => angekommene > vielleichtAeltere;
	}

	return {
		anfrage,
		get stand() {
			return stand;
		},
		get istFrisch() {
			return istFrisch;
		},
		get uebernommenUm() {
			return uebernommenUm;
		},
		get istDa() {
			return istDa;
		},
		mitFrischemStand,
		auffrischen,
		abJetzt
	};
}

async function fokusAufKarteHalten(bohneId: number) {
	await tick();
	if (document.activeElement === document.body) karteFokussieren(bohneId);
}

export function karteFokussieren(bohneId: number): void {
	document
		.querySelector<HTMLElement>(`[data-bohne="${bohneId}"] button:not([inert], [inert] *)`)
		?.focus();
}
