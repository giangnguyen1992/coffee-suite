// Protokoll der Timemore Dot, nach dem Herstellerdokument v1.0.3.
// Rahmen: A5 5A | Opcode | Befehl | Länge (2) | Daten | CRC (2), alles big-endian.

export const NOTIFY = 1, LESEN = 2, SCHREIBEN = 3;
export const GEWICHT = 0x01, TIMER = 0x02, AKKU = 0x05, EINHEIT = 0x06, MODUS = 0x08,
  AUSSCHALTEN = 0x0b, NAME = 0x0c, TARA = 0x0d, FIRMWARE = 0x10;

function crc16(bytes) {
  let crc = 0xffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1;
  }
  return crc;
}

export function rahmen(opcode, befehl, daten = []) {
  const kopf = [0xa5, 0x5a, opcode, befehl, daten.length >> 8, daten.length & 0xff, ...daten];
  const crc = crc16(kopf);
  return new Uint8Array([...kopf, crc >> 8, crc & 0xff]);
}

// Eine Notification kann mehrere Rahmen enthalten oder mitten in einem enden.
// Die eingehende CRC wird nicht geprüft: Firmware 1.0.4 schickt immer 00 00.
export function leser() {
  let rest = [];
  return (bytes) => {
    rest.push(...bytes);
    const fertig = [];
    while (rest.length >= 2) {
      if (rest[0] !== 0xa5 || rest[1] !== 0x5a) { rest.shift(); continue; }
      if (rest.length < 6) break;
      const laenge = (rest[4] << 8) | rest[5];
      if (laenge > 64) { rest.shift(); continue; }
      if (rest.length < laenge + 8) break;
      fertig.push({ opcode: rest[2], befehl: rest[3], daten: rest.slice(6, 6 + laenge) });
      rest = rest.slice(laenge + 8);
    }
    return fertig;
  };
}

export function messwert({ daten }) {
  const sicht = new DataView(Uint8Array.from(daten).buffer);
  return {
    gramm: sicht.getInt32(0) / 10,
    fluss: sicht.getInt16(4) / 10,
    timer: sicht.getUint16(6),
    ueberlast: sicht.getUint8(8) === 1,
  };
}

export const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join(' ');
