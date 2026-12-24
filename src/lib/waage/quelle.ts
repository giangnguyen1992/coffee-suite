export interface Quelle {
	bluetooth: Bluetooth | undefined;
	uhr: Uhr;
}

export interface Uhr {
	jetzt(): number;
	warten(ms: number, abbruch: AbortSignal): Promise<void>;
}

export interface Bluetooth {
	getDevices?(): Promise<Geraet[]>;
	requestDevice(auswahl: {
		filters: ({ services: number[] } | { namePrefix: string })[];
		optionalServices: number[];
	}): Promise<Geraet>;
}

export interface Geraet extends EventTarget {
	readonly gatt: Gatt;
	watchAdvertisements?(optionen: { signal: AbortSignal }): Promise<void>;
}

export interface Gatt {
	connect(): Promise<Gatt>;
	disconnect(): void;
	getPrimaryService(dienst: number): Promise<Dienst>;
}

export interface Dienst {
	getCharacteristic(merkmal: number): Promise<Merkmal>;
}

export interface Merkmal extends EventTarget {
	readonly value?: DataView;
	startNotifications(): Promise<unknown>;
	writeValueWithoutResponse(bytes: Uint8Array<ArrayBuffer>): Promise<void>;
}

export function echteQuelle(): Quelle {
	return {
		bluetooth: navigator.bluetooth,
		uhr: { jetzt: () => performance.now(), warten }
	};
}

export function warten(ms: number, abbruch: AbortSignal): Promise<void> {
	return new Promise((fertig) => {
		if (abbruch.aborted) return fertig();
		const timer = setTimeout(beenden, ms);
		abbruch.addEventListener('abort', beenden);
		function beenden() {
			clearTimeout(timer);
			abbruch.removeEventListener('abort', beenden);
			fertig();
		}
	});
}
