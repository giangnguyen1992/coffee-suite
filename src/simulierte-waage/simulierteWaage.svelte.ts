import type { Messpunkt } from '#lib/waage/erkennung.ts';
import { warten, type Bluetooth, type Quelle } from '#lib/waage/quelle.ts';

const DIENST = 0xfff0;
const MESSUNG = 0xfff1;
const BEFEHLE = 0xfff2;
const AUSSCHALTEN = 'a5 5a 03 0b 00 00 65 31';
const TARIEREN = 'a5 5a 03 0d 00 00 64 d1';
const TARA_WIRKT_NACH_MS = 400;
const GEWICHT_KOPF = [0xa5, 0x5a, 0x01, 0x01, 0x00, 0x09];
const GEWICHT_BYTES = 17;
const GLEICHMAESSIG_MS = 100;
const UNGLEICHMAESSIG_MS = [60, 120, 120];

export type SimulierteWaage = ReturnType<typeof simulierteWaage>;

type Vorgabe = {
	punkte: readonly Messpunkt[];
	tempo: number;
	mitFlag: boolean;
	bekannt?: boolean;
};

export function simulierteWaage({ punkte, tempo, mitFlag, bekannt = true }: Vorgabe) {
	const folge = abspielfolge(punkte);
	const ende = new AbortController();
	const befehle: string[] = [];
	let naechster = folge.next().value;
	const [anfang] = naechster;
	let begonnen: number | undefined;
	let an = $state(true);
	let abriss: AbortController | undefined;
	let verbunden = false;
	let sendet = false;
	let aufbauMs = 0;
	let lauscht: AbortSignal | undefined;
	let gewicht = naechster[1];
	let nullpunkt = 0;

	const uhr = {
		jetzt: () => Math.min(kurvenzeit(), naechster[0]),
		warten: (ms: number, abbruch: AbortSignal) => warten(ms / tempo, abbruch)
	};

	const messung = Object.assign(new EventTarget(), {
		value: new DataView(new ArrayBuffer(0)),
		writeValueWithoutResponse: nichtUnterstuetzt,
		async startNotifications() {
			verbindungVerlangen();
			sendet = true;
			if (begonnen === undefined) void abspielen();
		}
	});

	const steuerung = Object.assign(new EventTarget(), {
		startNotifications: nichtUnterstuetzt,
		async writeValueWithoutResponse(bytes: Uint8Array) {
			verbindungVerlangen();
			const befehl = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join(' ');
			befehle.push(befehl);
			if (befehl === AUSSCHALTEN) ausschalten();
			if (befehl === TARIEREN) void nullen();
		}
	});

	const dienst = {
		async getCharacteristic(merkmal: number) {
			verbindungVerlangen();
			if (merkmal === MESSUNG) return messung;
			if (merkmal === BEFEHLE) return steuerung;
			throw nichtGefunden();
		}
	};

	const gatt = {
		async connect() {
			if (aufbauMs) await uhr.warten(aufbauMs, ende.signal);
			if (!istErreichbar()) throw nichtErreichbar();
			verbunden = true;
			return gatt;
		},
		disconnect: trennen,
		async getPrimaryService(gesucht: number) {
			verbindungVerlangen();
			if (gesucht === DIENST) return dienst;
			throw nichtGefunden();
		}
	};

	const geraet = Object.assign(
		new EventTarget(),
		{ gatt },
		mitFlag && {
			async watchAdvertisements({ signal }: { signal: AbortSignal }) {
				signal.throwIfAborted();
				lauscht = signal;
				queueMicrotask(sichMelden);
			}
		}
	);

	const bluetooth: Bluetooth = {
		...(mitFlag && { getDevices: async () => (bekannt ? [geraet] : []) }),
		async requestDevice() {
			if (!istErreichbar()) throw nichtGefunden();
			bekannt = true;
			return geraet;
		}
	};

	async function abspielen() {
		begonnen = performance.now();
		while (!ende.signal.aborted) {
			while (naechster[0] <= kurvenzeit()) {
				gewicht = naechster[1];
				if (sendet) senden(gewicht - nullpunkt);
				naechster = folge.next().value;
			}
			await uhr.warten(naechster[0] - kurvenzeit(), ende.signal);
		}
	}

	async function nullen() {
		await uhr.warten(TARA_WIRKT_NACH_MS, ende.signal);
		nullpunkt = gewicht;
	}

	function kurvenzeit() {
		return begonnen === undefined ? anfang : anfang + (performance.now() - begonnen) * tempo;
	}

	function senden(gramm: number) {
		const rahmen = new DataView(new ArrayBuffer(GEWICHT_BYTES));
		GEWICHT_KOPF.forEach((byte, stelle) => rahmen.setUint8(stelle, byte));
		rahmen.setInt32(GEWICHT_KOPF.length, Math.round(gramm * 10));
		messung.value = rahmen;
		messung.dispatchEvent(new Event('characteristicvaluechanged'));
	}

	function sichMelden() {
		if (!lauscht || lauscht.aborted || verbunden || !istErreichbar()) return;
		geraet.dispatchEvent(new Event('advertisementreceived'));
	}

	function istErreichbar() {
		return an && !abriss && !ende.signal.aborted;
	}

	function verbindungVerlangen() {
		if (!verbunden) throw nichtErreichbar();
	}

	function trennen() {
		if (!verbunden) return;
		verbunden = false;
		sendet = false;
		geraet.dispatchEvent(new Event('gattserverdisconnected'));
		sichMelden();
	}

	function ausschalten() {
		an = false;
		trennen();
	}

	return {
		quelle: { bluetooth, uhr } satisfies Quelle,
		befehle: befehle as readonly string[],
		get an() {
			return an;
		},
		aufbauDauern(ms: number) {
			aufbauMs = ms;
		},
		ausschalten,
		einschalten() {
			an = true;
			sichMelden();
		},
		async abreissen(ms: number) {
			abriss?.abort();
			const dieser = new AbortController();
			abriss = dieser;
			trennen();
			await uhr.warten(ms, AbortSignal.any([dieser.signal, ende.signal]));
			if (abriss !== dieser) return;
			abriss = undefined;
			sichMelden();
		},
		beenden() {
			ende.abort();
			trennen();
		}
	};
}

function* abspielfolge(punkte: readonly Messpunkt[]): Generator<Messpunkt, never> {
	let [vorher, gramm] = punkte[0];
	let ms = vorher;
	let gleichmaessige = 0;
	for (let stelle = 0; ; stelle++) {
		const punkt = punkte.at(stelle) ?? [vorher + GLEICHMAESSIG_MS, gramm];
		const abstand = punkt[0] - vorher;
		ms +=
			abstand === GLEICHMAESSIG_MS
				? UNGLEICHMAESSIG_MS[gleichmaessige++ % UNGLEICHMAESSIG_MS.length]
				: abstand;
		[vorher, gramm] = punkt;
		yield [ms, gramm];
	}
}

function nichtErreichbar() {
	return new DOMException('Die simulierte Waage ist nicht erreichbar', 'NetworkError');
}

function nichtGefunden() {
	return new DOMException('Die simulierte Waage hat das nicht', 'NotFoundError');
}

async function nichtUnterstuetzt(): Promise<never> {
	throw new DOMException('Die simulierte Waage kann das nicht', 'NotSupportedError');
}
