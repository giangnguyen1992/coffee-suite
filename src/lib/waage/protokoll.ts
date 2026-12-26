const ANFANG = [0xa5, 0x5a] as const;
const KOPF_BYTES = 6;
const CRC_BYTES = 2;
const GEWICHT_BYTES = 4;
const MAX_DATEN_BYTES = 64;
const MELDUNG = 1;
const GEWICHT = 1;

export const AUSSCHALTEN = Uint8Array.of(0xa5, 0x5a, 0x03, 0x0b, 0x00, 0x00, 0x65, 0x31);
export const TARIEREN = Uint8Array.of(0xa5, 0x5a, 0x03, 0x0d, 0x00, 0x00, 0x64, 0xd1);

export function leser(): (nachricht: Uint8Array) => number[] {
	let rest = new Uint8Array();
	return (nachricht) => {
		const bytes = new Uint8Array([...rest, ...nachricht]);
		const sicht = new DataView(bytes.buffer);
		const gewichte: number[] = [];
		let ab = 0;
		while (ab + ANFANG.length <= bytes.length) {
			if (bytes[ab] !== ANFANG[0] || bytes[ab + 1] !== ANFANG[1]) {
				ab++;
				continue;
			}
			if (ab + KOPF_BYTES > bytes.length) break;
			const laenge = sicht.getUint16(ab + 4);
			if (laenge > MAX_DATEN_BYTES) {
				ab++;
				continue;
			}
			const ende = ab + KOPF_BYTES + laenge + CRC_BYTES;
			if (ende > bytes.length) break;
			const istGewicht = bytes[ab + 2] === MELDUNG && bytes[ab + 3] === GEWICHT;
			if (istGewicht && laenge >= GEWICHT_BYTES) {
				gewichte.push(sicht.getInt32(ab + KOPF_BYTES) / 10);
			}
			ab = ende;
		}
		rest = bytes.slice(ab);
		return gewichte;
	};
}
