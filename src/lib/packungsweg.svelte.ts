import { tick } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import type { RemoteQueryUpdate } from '$app/server';
import { emptyBag, openBag, saveBag } from './beanCatalog.remote.ts';
import { neuLadenWennGesperrt } from './gesperrt.ts';
import type { FoundBean } from './server/beanCatalog/index.ts';

const KEINE_ANTWORT = 'Keine Antwort. Versuch es noch einmal.';
const UNKLAR = 'Keine Antwort. Schau nach, ob die Packung schon im Schrank liegt.';
const SCHON_LEER = 'Diese Packung ist schon leer.';
const GIBT_ES_NICHT = 'Diese Bohne gibt es nicht mehr.';

type Aufmachfrage =
	| { art: 'aufmachen'; bohne: FoundBean; packungId: number }
	| {
			art: 'andere-offen';
			bohne: FoundBean;
			packungId: number;
			offene: FoundBean[];
			istNeu: boolean;
	  };
type Leerfrage = { art: 'leer'; bohne: FoundBean; packungId: number };
type Kauffrage = { art: 'nachgekauft'; bohne: FoundBean };
type Frage = Aufmachfrage | Leerfrage | Kauffrage;

type Stand =
	| { status: 'ruht' }
	| { status: 'fragt'; frage: Frage; meldung?: string }
	| { status: 'laeuft'; frage?: Frage }
	| { status: 'endet'; frage: Frage; meldung: string };

type Umgebung = {
	frisch: {
		readonly anfrage: RemoteQueryUpdate;
		readonly istDa: boolean;
		mitFrischemStand: <Antwort>(aufrufen: () => Promise<Antwort>) => Promise<Antwort>;
		auffrischen: () => Promise<void>;
		abJetzt: () => () => boolean;
	};
	onerledigt: (bohneId: number) => void;
	fokusRetten: (bohneId: number) => void;
};

export type Packungsweg = ReturnType<typeof packungswegErzeugen>;

export function packungswegErzeugen({ frisch, onerledigt, fokusRetten }: Umgebung) {
	const istNachgesehen = new SvelteMap<number, () => boolean>();
	let stand = $state.raw<Stand>({ status: 'ruht' });
	let angetippt: Element | null = null;

	function antippen(art: 'aufmachen' | 'leer' | 'nachgekauft', bohne: FoundBean) {
		if (stand.status === 'laeuft') return;
		angetippt = document.activeElement;
		const { openBagId: offenePackungId, nextBagId: naechstePackungId } = bohne;
		if (art === 'nachgekauft') {
			const frage = { art, bohne };
			const istUnklar = istNachgesehen.get(bohne.id)?.() === false;
			stand = istUnklar ? beenden(frage, UNKLAR) : { status: 'fragt', frage };
		} else if (art === 'leer' && offenePackungId !== null) {
			stand = { status: 'fragt', frage: { art, bohne, packungId: offenePackungId } };
		} else if (art === 'aufmachen' && naechstePackungId !== null) {
			void aufmachen({ art, bohne, packungId: naechstePackungId });
		}
	}

	function aufmachen(frage: Aufmachfrage, leere?: FoundBean) {
		const { bohne, packungId } = frage;
		const offene = frage.art === 'andere-offen' ? frage.offene : [];
		const andere = offene.flatMap(({ openBagId: id }) =>
			id === null ? [] : [{ bagId: id, isEmpty: id === leere?.openBagId }]
		);
		return ausfuehren(frage, async () => {
			const eingabe = { beanId: bohne.id, bagId: packungId, others: andere };
			const antwort = await openBag(eingabe).updates(frisch.anfrage);
			switch (antwort.result) {
				case 'geoeffnet':
					return { status: 'ruht' };
				case 'andere-offen': {
					const istNeu = frage.art === 'andere-offen';
					return {
						status: 'fragt',
						frage: { art: 'andere-offen', bohne, packungId, offene: antwort.openBeans, istNeu }
					};
				}
				case 'ueberholt':
					return beenden(frage, SCHON_LEER);
				case 'not-found':
					return beenden(frage, GIBT_ES_NICHT);
				default:
					return antwort satisfies never;
			}
		});
	}

	const leerMelden = (frage: Leerfrage) =>
		ausfuehren(frage, async () => {
			const eingabe = { beanId: frage.bohne.id, bagId: frage.packungId };
			const urteil = await emptyBag(eingabe).updates(frisch.anfrage);
			return urteil === 'empty' ? { status: 'ruht' } : beenden(frage, GIBT_ES_NICHT);
		});

	const nachkaufen = (frage: Kauffrage, roestdatum: string | undefined) =>
		ausfuehren(
			frage,
			async () => {
				const eingabe = { beanId: frage.bohne.id, roastDate: roestdatum };
				const urteil = await saveBag(eingabe).updates(frisch.anfrage);
				return urteil === 'saved' ? { status: 'ruht' } : beenden(frage, GIBT_ES_NICHT);
			},
			() => {
				istNachgesehen.set(frage.bohne.id, frisch.abJetzt());
				return beenden(frage, UNKLAR);
			}
		);

	async function ausfuehren(
		frage: Frage,
		aufrufen: () => Promise<Stand>,
		ohneAntwort: () => Stand = () => ({ status: 'fragt', frage, meldung: KEINE_ANTWORT })
	) {
		if (stand.status === 'laeuft') return;
		stand = { status: 'laeuft', frage: stand.status === 'ruht' ? undefined : frage };
		let danach: Stand;
		try {
			danach = await frisch.mitFrischemStand(aufrufen);
		} catch (fehler) {
			if (!frisch.istDa) return;
			await neuLadenWennGesperrt(fehler);
			danach = ohneAntwort();
		}
		stand = danach;
		if (danach.status === 'ruht' && frisch.istDa) onerledigt(frage.bohne.id);
	}

	async function schliessen(bohneId: number) {
		const istUngewiss = 'meldung' in stand;
		stand = stand.status === 'laeuft' ? { status: 'laeuft' } : { status: 'ruht' };
		await tick();
		for (const retten of [() => fokussieren(angetippt), () => fokusRetten(bohneId)]) {
			if (document.activeElement === document.body) retten();
		}
		if (istUngewiss) await frisch.auffrischen();
	}

	return {
		get stand() {
			return stand;
		},
		get laeuft() {
			return stand.status === 'laeuft';
		},
		antippen,
		aufmachen,
		leerMelden,
		nachkaufen,
		schliessen
	};
}

function beenden(frage: Frage, meldung: string): Stand {
	return { status: 'endet', frage, meldung };
}

function fokussieren(element: Element | null): void {
	if (element instanceof HTMLElement) element.focus();
}
