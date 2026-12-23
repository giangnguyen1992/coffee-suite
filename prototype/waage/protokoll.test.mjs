import test from 'node:test';
import assert from 'node:assert/strict';
import { rahmen, leser, messwert, hex, SCHREIBEN, TARA, EINHEIT } from './protokoll.js';

const gewicht = (...g) => [0xa5, 0x5a, 1, 1, 0, 9, ...g, 0, 0, 0, 0, 0, 0, 0];
const ANTWORT_EINHEIT = [0xa5, 0x5a, 3, 6, 0, 1, 1, 0, 0];

test('Befehle stimmen mit bekannten Rahmen überein', () => {
  assert.equal(hex(rahmen(SCHREIBEN, TARA)), 'a5 5a 03 0d 00 00 64 d1');
  assert.equal(hex(rahmen(SCHREIBEN, EINHEIT, [0])), 'a5 5a 03 06 00 01 00 e8 a7');
});

test('liest positive und negative Gewichte', () => {
  assert.equal(messwert(leser()(gewicht(0, 0, 1, 6))[0]).gramm, 26.2);
  assert.equal(messwert(leser()(gewicht(0xff, 0xff, 0xfe, 0x0b))[0]).gramm, -50.1);
});

test('trennt zwei Rahmen in einer Notification', () => {
  const r = leser()([...ANTWORT_EINHEIT, ...gewicht(0, 0, 0, 0)]);
  assert.deepEqual(r.map((x) => x.befehl), [6, 1]);
});

test('setzt einen geteilten Rahmen zusammen und überspringt Müll', () => {
  const lies = leser();
  const ganz = [0x00, 0xa5, ...gewicht(0, 0, 1, 6)];
  assert.equal(lies(ganz.slice(0, 9)).length, 0);
  assert.equal(messwert(lies(ganz.slice(9))[0]).gramm, 26.2);
});
