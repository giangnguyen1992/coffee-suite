import { tick } from 'svelte';
import type { RemoteQuery } from '$app/server';
import { neuLadenWennGesperrt } from './gesperrt.ts';
import { verbindung } from './verbindung.svelte.ts';

export type FrischerStand<Stand extends { gelesenUm: number } = { gelesenUm: number }> = ReturnType<
	typeof frischHalten<Stand>
>;

export function frischHalten<Stand extends { gelesenUm: number }>(
	quelle: RemoteQuery<Stand> | (() => RemoteQuery<Stand>),
	erster: Stand
) {
	const anfragen = () => (typeof quelle === 'function' ? quelle() : quelle);
	let stand = $state.raw(erster);
	let istFrisch = $state(true);
	let beobachtet = $state(false);
	let gelesenNach = $state(-Infinity);
	let uebernommenUm = performance.now();
	let istDa = true;

	$effect(() => () => {
		istDa = false;
	});
	$effect(beobachten);

	function beobachten() {
		if (!beobachtet || !anfragen().current) return;
		queueMicrotask(uebernehmen);
	}

	function uebernehmen() {
		const neuer = istDa ? anfragen().current : undefined;
		if (!neuer || neuer.gelesenUm <= stand.gelesenUm) return;
		const karte = document.activeElement?.closest<HTMLElement>('[data-bohne]')?.dataset.bohne;
		uebernommenUm = performance.now();
		stand = neuer;
		istFrisch = true;
		if (karte) void fokusAufKarteHalten(Number(karte));
	}

	async function mitFrischemStand<Antwort>(aufrufen: () => Promise<Antwort>): Promise<Antwort> {
		const vorher = stand;
		const begonnenUm = performance.now();
		try {
			const antwort = await verbindung.beobachten(aufrufen());
			uebernehmen();
			if (stand !== vorher) gelesenNach = Math.max(gelesenNach, begonnenUm);
			return antwort;
		} catch (fehler) {
			if (stand === vorher) istFrisch = false;
			throw fehler;
		}
	}

	async function auffrischen(): Promise<void> {
		try {
			const antwort = mitFrischemStand(() => anfragen().refresh());
			beobachtet = true;
			await antwort;
		} catch (fehler) {
			if (istDa) await neuLadenWennGesperrt(fehler);
		}
	}

	function abJetzt(): () => boolean {
		const jetzt = performance.now();
		return () => gelesenNach >= jetzt;
	}

	return {
		get anfrage() {
			return anfragen();
		},
		get stand() {
			return stand;
		},
		get istFrisch() {
			return istFrisch;
		},
		get uebernommenUm() {
			return uebernommenUm;
		},
		get gelesenNach() {
			return gelesenNach;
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
