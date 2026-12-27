import { createContext } from 'svelte';
import type { Messpunkt } from './erkennung.ts';
import { AUSSCHALTEN, leser, TARIEREN } from './protokoll.ts';
import type { Geraet, Merkmal, Quelle, Uhr } from './quelle.ts';
import { ruheErzeugen } from './ruhe.ts';

export type Verbindung = 'ohneBluetooth' | 'unbekannt' | 'vergisst' | 'sucht' | 'verbunden';
export type Waage = ReturnType<typeof waageErzeugen>;

const DIENST = 0xfff0;
const MESSUNG = 0xfff1;
const BEFEHLE = 0xfff2;
const NAMENSANFAENGE = ['TIMEMORE', 'Timemore', 'TES017'];
const VERSUCH_MS = 10_000;
const LAUSCHRUNDE_MS = 10_000;
const NEUER_VERSUCH_MS = 2000;
const AUFGEBEN_MS = 30_000;
const KURVE_MS = 10 * 60_000;

export const [waageHolen, waageSetzen] = createContext<Waage>();

export function waageErzeugen() {
	let verbindung = $state<Verbindung>('sucht');
	let kurve = $state.raw<readonly Messpunkt[]>([]);
	let tariertUm = $state<number>();
	let quelle: Quelle | undefined;
	let ruhe = ruheErzeugen();
	let suche = new AbortController();
	let lauschrunde: AbortController | undefined;
	let benutzt: Geraet | undefined;
	let steuerung: Merkmal | undefined;

	function anschliessen(neue: Quelle): void {
		trennen();
		quelle = neue;
		if (!neue.bluetooth) verbindung = 'ohneBluetooth';
		else if (!neue.bluetooth.getDevices) verbindung = 'vergisst';
		else void bekannteSuchen(neue.bluetooth.getDevices(), neue.uhr, suche.signal);
	}

	function trennen(): void {
		suche.abort();
		suche = new AbortController();
		quelle = undefined;
		ruhe = ruheErzeugen();
		kurve = [];
		tariertUm = undefined;
		verbindung = 'sucht';
	}

	async function verbinden(): Promise<void> {
		const gefragt = quelle;
		if (!gefragt?.bluetooth || verbindung === 'verbunden') return;
		const gewaehlt = await gefragt.bluetooth
			.requestDevice({
				filters: [{ services: [DIENST] }, ...NAMENSANFAENGE.map((namePrefix) => ({ namePrefix }))],
				optionalServices: [DIENST]
			})
			.catch(nurErwartete);
		if (!gewaehlt || quelle !== gefragt || istVerbundenMit(gewaehlt)) return;
		suche.abort();
		suche = new AbortController();
		void dranbleiben(gewaehlt, gefragt.uhr, suche.signal, 'gewaehlt');
	}

	async function bekannteSuchen(bekannte: Promise<Geraet[]>, uhr: Uhr, abbruch: AbortSignal) {
		const [geraet] = (await bekannte.catch(nurErwartete)) ?? [];
		if (abbruch.aborted) return;
		if (geraet) await dranbleiben(geraet, uhr, abbruch, 'bekannt');
		else verbindung = 'unbekannt';
	}

	async function dranbleiben(
		geraet: Geraet,
		uhr: Uhr,
		abbruch: AbortSignal,
		gefundenAls: 'gewaehlt' | 'bekannt'
	) {
		let hoertZuerst = gefundenAls === 'bekannt';
		while (!abbruch.aborted) {
			verbindung = 'sucht';
			if (!geraet.watchAdvertisements) {
				if (await wiederholen(geraet, uhr, abbruch)) continue;
				if (!abbruch.aborted) verbindung = 'vergisst';
				return;
			}
			if (hoertZuerst) await lauschen(geraet, uhr, abbruch);
			hoertZuerst = true;
			await verbindungHalten(geraet, uhr, abbruch, abbruch);
		}
	}

	async function wiederholen(geraet: Geraet, uhr: Uhr, abbruch: AbortSignal): Promise<boolean> {
		const aufgeben = nachAblauf(uhr, AUFGEBEN_MS, abbruch);
		while (!aufgeben.aborted) {
			if (await verbindungHalten(geraet, uhr, abbruch, aufgeben)) return true;
			await uhr.warten(NEUER_VERSUCH_MS, aufgeben);
		}
		return false;
	}

	async function lauschen(geraet: Geraet, uhr: Uhr, abbruch: AbortSignal): Promise<void> {
		const gehoert = new AbortController();
		const fertig = AbortSignal.any([abbruch, gehoert.signal]);
		geraet.addEventListener('advertisementreceived', () => gehoert.abort(), { signal: fertig });
		while (!fertig.aborted) {
			const runde = new AbortController();
			lauschrunde = runde;
			const signal = AbortSignal.any([fertig, runde.signal]);
			void geraet.watchAdvertisements?.({ signal }).catch(nurErwartete);
			await uhr.warten(LAUSCHRUNDE_MS, signal);
			runde.abort();
		}
	}

	function verbindungHalten(
		geraet: Geraet,
		uhr: Uhr,
		abbruch: AbortSignal,
		aufgeben: AbortSignal
	): Promise<boolean> {
		if (abbruch.aborted) return Promise.resolve(false);
		const { promise, resolve } = Promise.withResolvers<boolean>();
		const ende = new AbortController();
		const signal = AbortSignal.any([abbruch, ende.signal]);
		let hatGewicht = false;

		benutzt = geraet;
		geraet.addEventListener('gattserverdisconnected', () => ende.abort(), { signal });
		signal.addEventListener('abort', () => {
			benutzt = undefined;
			steuerung = undefined;
			geraet.gatt.disconnect();
			resolve(hatGewicht);
		});
		const zuSpaet = () => {
			if (!hatGewicht) ende.abort();
		};
		aufgeben.addEventListener('abort', zuSpaet, { signal });
		void uhr.warten(VERSUCH_MS, signal).then(zuSpaet);
		void aufbauen();
		return promise;

		async function aufbauen() {
			try {
				const gatt = await geraet.gatt.connect();
				if (signal.aborted) {
					if (benutzt !== geraet) gatt.disconnect();
					return;
				}
				const dienst = await gatt.getPrimaryService(DIENST);
				const befehle = await dienst.getCharacteristic(BEFEHLE);
				const messung = await dienst.getCharacteristic(MESSUNG);
				const lesen = leser();
				messung.addEventListener(
					'characteristicvaluechanged',
					() => {
						for (const gramm of lesen(bytesVon(messung))) gewichtNehmen(gramm, befehle);
					},
					{ signal }
				);
				await messung.startNotifications();
			} catch (fehler) {
				ende.abort();
				nurErwartete(fehler);
			}
		}

		function gewichtNehmen(gramm: number, befehle: Merkmal) {
			const jetzt = uhr.jetzt();
			kurve = [...kurve.filter(([ms]) => ms >= jetzt - KURVE_MS), [jetzt, gramm]];
			if (!hatGewicht) {
				hatGewicht = true;
				steuerung = befehle;
				verbindung = 'verbunden';
				ruhe.gebraucht(jetzt);
			}
			if (ruhe.sollAusschalten(gramm, jetzt)) schicken(befehle, AUSSCHALTEN);
		}
	}

	function tarieren(): void {
		const [letzterMesswertUm] = kurve.at(-1) ?? [];
		if (!quelle || !steuerung || letzterMesswertUm === undefined) return;
		tariertUm = letzterMesswertUm;
		ruhe.gebraucht(quelle.uhr.jetzt());
		schicken(steuerung, TARIEREN);
	}

	function istVerbundenMit(geraet: Geraet): boolean {
		return verbindung === 'verbunden' && benutzt === geraet;
	}

	return {
		zustand: {
			get verbindung() {
				return verbindung;
			},
			get kurve() {
				return kurve;
			},
			get tariertUm() {
				return tariertUm;
			}
		},
		anschliessen,
		trennen,
		verbinden,
		tarieren,
		getraenkAngetippt() {
			if (quelle) ruhe.gebraucht(quelle.uhr.jetzt());
		},
		zurueckImFenster() {
			lauschrunde?.abort();
		}
	};
}

function schicken(steuerung: Merkmal, befehl: Uint8Array<ArrayBuffer>): void {
	void steuerung.writeValueWithoutResponse(befehl).catch(nurErwartete);
}

function nachAblauf(uhr: Uhr, ms: number, abbruch: AbortSignal): AbortSignal {
	const abgelaufen = new AbortController();
	void uhr.warten(ms, abbruch).then(() => abgelaufen.abort());
	return abgelaufen.signal;
}

function bytesVon({ value }: Merkmal): Uint8Array {
	if (!value) return new Uint8Array();
	return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
}

function nurErwartete(fehler: unknown): void {
	if (!(fehler instanceof DOMException)) throw fehler;
}
