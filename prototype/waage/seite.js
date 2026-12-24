import * as p from './protokoll.js';

const $ = (id) => document.getElementById(id);
const DIENST = 0xfff0;
const VORLAUF_MS = 10_000; // so viel vor dem Start kommt mit in die Aufnahme

let verbindet = false, gewollt = false;
let geraet, befehle, lies, wachhalter, sperre;
let punkte = []; // [ms, Gramm, Fluss, Timer, Überlast]
let roh = []; // [ms, Bytes als Hex], jede Notification genau so, wie sie ankam
let aufnahme = null; // { start } solange sie läuft
let letzte = null;
let tara = null;
let ersterWert = false;
let takt = { anzahl: 0, luecke: 0, seit: performance.now() };

function log(ereignis, mehr = {}) {
  const zeit = new Date();
  const text = Object.entries(mehr).map(([k, v]) => `${k}=${v}`).join(' ');
  $('log').prepend(`${zeit.toLocaleTimeString('de')} ${ereignis} ${text}\n`);
  sende('/protokoll', { zeit: zeit.toISOString(), ereignis, ...mehr }).catch(() => {});
}

async function sende(pfad, inhalt) {
  const antwort = await fetch(pfad, { method: 'POST', body: JSON.stringify(inhalt) });
  if (!antwort.ok) throw new Error(`Server antwortet ${antwort.status}`);
}

function zeigeStatus(text, verbunden) {
  $('status').textContent = text;
  for (const knopf of document.querySelectorAll('[data-befehl]')) knopf.disabled = !verbunden;
  $('aufnahme').disabled = !verbunden && !aufnahme;
  $('trennen').disabled = !verbunden;
  $('wieder').disabled = verbunden || !geraet;
  $('verbinden').disabled = $('alle').disabled = verbunden;
}

// ---- Verbinden ----

async function auswaehlen(alle) {
  try {
    const optionalServices = [DIENST, 'device_information'];
    const gewaehlt = await navigator.bluetooth.requestDevice(alle
      ? { acceptAllDevices: true, optionalServices }
      : { filters: [{ services: [DIENST] }, { namePrefix: 'TIMEMORE' }, { namePrefix: 'Timemore' }, { namePrefix: 'TES017' }], optionalServices });
    merke(gewaehlt);
    log('ausgewählt', { name: geraet.name, alle });
    await verbinde('nach Auswahl');
  } catch (fehler) {
    log('Auswahl fehlgeschlagen', { fehler: String(fehler) });
  }
}

function merke(neu) {
  if (geraet === neu) return;
  geraet?.removeEventListener('gattserverdisconnected', getrennt);
  geraet?.removeEventListener('advertisementreceived', gehoert);
  geraet = neu;
  geraet.addEventListener('advertisementreceived', gehoert);
  geraet.addEventListener('gattserverdisconnected', getrennt);
}

async function verbinde(art) {
  if (verbindet) return false;
  verbindet = true;
  const start = performance.now();
  zeigeStatus('verbindet …', false);
  try {
    const gatt = await geraet.gatt.connect();
    const dienst = await gatt.getPrimaryService(DIENST);
    befehle = await dienst.getCharacteristic(0xfff2);
    const messung = await dienst.getCharacteristic(0xfff1);
    lies = p.leser();
    ersterWert = false;
    messung.removeEventListener('characteristicvaluechanged', empfangen);
    messung.addEventListener('characteristicvaluechanged', empfangen);
    await messung.startNotifications();
    takt = { anzahl: 0, luecke: 0, seit: performance.now() };
    sucheAus();
    zeigeStatus(`verbunden mit ${geraet.name ?? 'Waage'}`, true);
    log('verbunden', { art, ms: Math.round(performance.now() - start) });
    wachBleiben();
    setTimeout(() => {
      if (geraet.gatt.connected && !ersterWert) log('nach 5 s noch kein Gewicht');
    }, 5000);
    return true;
  } catch (fehler) {
    geraet.gatt.disconnect();
    zeigeStatus('nicht verbunden', false);
    log('Verbinden fehlgeschlagen', { art, ms: Math.round(performance.now() - start), fehler: String(fehler) });
    return false;
  } finally {
    verbindet = false;
  }
}

function getrennt() {
  const letzter = punkte.at(-1);
  log('getrennt', { msSeitLetztemWert: letzter ? Math.round(performance.now() - letzter[0]) : null, sichtbar: document.visibilityState });
  zeigeStatus('getrennt', false);
  // Nach dem Knopf „Trennen“ bleibt sie getrennt, sonst wartet die Seite auf die Waage.
  if (!gewollt && !verbindet) sucheAn('nach Trennung');
  gewollt = false;
}

// Nur mit dem Flag für dauerhafte Freigaben: nach dem Neuladen ohne Dialog verbinden.
async function vonSelbst() {
  if (!navigator.bluetooth) return log('kein Web Bluetooth in diesem Browser');
  const flag = 'getDevices' in navigator.bluetooth;
  log('Seite geladen', { flag, browser: navigator.userAgent.match(/Edg\/[\d.]+|Chrome\/[\d.]+/g)?.at(-1) });
  if (!flag) return;
  const [bekannt] = await navigator.bluetooth.getDevices();
  if (!bekannt) return log('kein Gerät freigegeben');
  merke(bekannt);
  if (!await verbinde('nach Neuladen, direkt')) sucheAn('nach Neuladen');
}

// Lauschen, bis die Waage sich meldet. Chrome bricht das ab, sobald das Fenster den Fokus
// verliert, deshalb fängt die Seite bei der Rückkehr und alle 10 s neu an.
let suche = null; // { art, start, abbruch }

function sucheAn(art) {
  if (!geraet?.watchAdvertisements) return;
  sucheAus();
  suche = { art, start: performance.now(), abbruch: null };
  log('Suche beginnt', { art });
  lausche();
}

function sucheAus() {
  suche?.abbruch?.abort();
  suche = null;
}

async function lausche() {
  if (!suche || verbindet || !document.hasFocus()) return;
  suche.abbruch?.abort();
  const abbruch = (suche.abbruch = new AbortController());
  zeigeStatus('sucht die Waage …', false);
  try {
    await geraet.watchAdvertisements({ signal: abbruch.signal });
    log('lauscht');
  } catch (fehler) {
    if (!abbruch.signal.aborted) log('Lauschen fehlgeschlagen', { fehler: String(fehler) });
  }
}

async function gehoert(e) {
  if (!suche || verbindet) return;
  const { art, start } = suche;
  log('Waage gehört', { nachMs: Math.round(performance.now() - start), rssi: e.rssi, dienste: [...e.uuids].join(',') });
  suche.abbruch?.abort();
  if (!await verbinde(`${art}, mit Lauschen`)) lausche();
}

setInterval(lausche, 10_000);
window.addEventListener('focus', () => { log('Fokus', { da: true }); lausche(); });
window.addEventListener('blur', () => log('Fokus', { da: false }));

async function wachBleiben() {
  if (document.visibilityState !== 'visible' || (sperre && !sperre.released)) return;
  try { sperre = await navigator.wakeLock?.request('screen'); } catch (fehler) { log('Wake Lock abgelehnt', { fehler: String(fehler) }); }
}

// ---- Empfangen ----

function empfangen(ereignis) {
  const jetzt = performance.now();
  const wert = ereignis.target.value;
  const bytes = new Uint8Array(wert.buffer, wert.byteOffset, wert.byteLength);
  roh.push([jetzt, p.hex(bytes)]);
  if (!aufnahme) while (roh[0][0] < jetzt - 60_000) roh.shift();
  for (const r of lies(bytes)) {
    if (r.opcode === p.NOTIFY && r.befehl === p.GEWICHT && r.daten.length === 9) gewicht(jetzt, p.messwert(r));
    else antwort(r);
  }
}

function gewicht(jetzt, m) {
  if (!ersterWert) { ersterWert = true; log('erstes Gewicht', { gramm: m.gramm }); }
  const davor = punkte.at(-1);
  if (davor && takt.anzahl) takt.luecke = Math.max(takt.luecke, jetzt - davor[0]);
  takt.anzahl++;
  punkte.push([jetzt, m.gramm, m.fluss, m.timer, m.ueberlast ? 1 : 0]);
  if (!aufnahme) while (punkte[0][0] < jetzt - 60_000) punkte.shift();
  // Wie lange kommen nach der Tara noch alte Gewichte?
  if (tara) {
    if (Math.abs(m.gramm) < 0.3) { log('Tara wirkt', { ms: Math.round(jetzt - tara.start), vorher: tara.vorher }); tara = null; }
    else if (jetzt - tara.start > 5000) { log('Tara wirkt nach 5 s nicht', { gramm: m.gramm }); tara = null; }
  }
}

function antwort({ opcode, befehl, daten }) {
  const name = { [p.TIMER]: 'Timer', [p.AKKU]: 'Akku', [p.EINHEIT]: 'Einheit', [p.MODUS]: 'Modus', [p.AUSSCHALTEN]: 'Ausschalten', [p.NAME]: 'Name', [p.TARA]: 'Tara', [p.FIRMWARE]: 'Firmware' }[befehl] ?? 'unbekannt';
  const mehr = { op: opcode, befehl: befehl.toString(16).padStart(2, '0'), daten: p.hex(daten) };
  if (opcode === p.SCHREIBEN) mehr.ok = daten[0] === 1;
  else if (befehl === p.AKKU) mehr.prozent = daten[1];
  else if (befehl === p.EINHEIT) mehr.einheit = daten[0] === 0 ? 'g' : 'oz';
  else if (befehl === p.FIRMWARE || befehl === p.NAME) mehr.text = new TextDecoder().decode(Uint8Array.from(daten));
  log(`Antwort ${name}`, mehr);
}

// ---- Befehle ----

async function schicke(name, ...teile) {
  try {
    await befehle.writeValueWithoutResponse(p.rahmen(...teile));
    log(`gesendet: ${name}`);
  } catch (fehler) {
    log(`Senden fehlgeschlagen: ${name}`, { fehler: String(fehler) });
  }
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

$('tara').onclick = () => {
  tara = { start: performance.now(), vorher: punkte.at(-1)?.[1] };
  schicke('Tara', p.SCHREIBEN, p.TARA);
};
$('infos').onclick = async () => {
  for (const [name, befehl] of [['Akku', p.AKKU], ['Einheit', p.EINHEIT], ['Firmware', p.FIRMWARE], ['Name', p.NAME]]) {
    await schicke(`${name} lesen`, p.LESEN, befehl);
    await pause(200);
  }
};
$('einheit').onclick = () => schicke('Einheit Gramm', p.SCHREIBEN, p.EINHEIT, [0]);
$('modus').onclick = () => schicke('Standardmodus', p.SCHREIBEN, p.MODUS, [1, 0]);
$('aus').onclick = () => schicke('Ausschalten', p.SCHREIBEN, p.AUSSCHALTEN);
$('wachhalten').onchange = (e) => {
  clearInterval(wachhalter);
  log('Keepalive', { an: e.target.checked });
  if (e.target.checked) wachhalter = setInterval(() => geraet?.gatt.connected && schicke('Keepalive', p.LESEN, p.AKKU), 10_000);
};
$('verbinden').onclick = () => auswaehlen(false);
$('alle').onclick = () => auswaehlen(true);
$('wieder').onclick = () => verbinde('Knopf, ohne Dialog');
$('trennen').onclick = () => { gewollt = true; geraet.gatt.disconnect(); };

// ---- Aufnahme ----

$('aufnahme').onclick = () => (aufnahme ? beende() : starte());

function starte() {
  aufnahme = { start: performance.now(), beginn: new Date() };
  $('aufnahme').textContent = 'Aufnahme beenden';
  $('angaben').hidden = true;
  log('Aufnahme gestartet');
}

async function beende() {
  const { start, beginn } = aufnahme;
  aufnahme = null;
  $('aufnahme').textContent = 'Aufnahme starten';
  $('aufnahme').disabled = !geraet?.gatt.connected;
  const kurve = punkte.filter(([t]) => t >= start - VORLAUF_MS).map(([t, ...w]) => [Math.round(t - start), ...w]);
  letzte = {
    id: `shot-${beginn.toISOString().slice(0, 19).replaceAll(':', '-')}`,
    beginn: beginn.toISOString(),
    spalten: ['ms ab Aufnahmestart', 'Gramm', 'Fluss g/s', 'Timer s', 'Überlast'],
    angaben: {}, punkte: kurve,
    roh: roh.filter(([t]) => t >= start - VORLAUF_MS).map(([t, h]) => [Math.round(t - start), h]),
  };
  $('formular').reset();
  $('angaben').hidden = false;
  await speichere();
  log('Aufnahme beendet', { id: letzte.id, punkte: kurve.length, roh: letzte.roh.length });
}

async function speichere() {
  try {
    await sende('/aufnahme', letzte);
    $('gespeichert').textContent = `Gespeichert: ${letzte.id}`;
  } catch (fehler) {
    // Ein echter Shot lässt sich nicht wiederholen: dann eben als Download sichern.
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(letzte)], { type: 'application/json' }));
    link.download = `${letzte.id}.json`;
    link.click();
    $('gespeichert').textContent = `Server nicht erreichbar, als Download gesichert (${fehler.message})`;
  }
}

$('formular').onsubmit = (e) => {
  e.preventDefault();
  const daten = new FormData(e.target);
  letzte.angaben = { ...Object.fromEntries(daten), verunglueckt: daten.has('verunglueckt') };
  speichere();
};
window.addEventListener('beforeunload', (e) => { if (aufnahme) e.preventDefault(); });

// ---- Anzeige ----

function zeichne() {
  requestAnimationFrame(zeichne);
  const letzter = punkte.at(-1);
  if (!letzter) return;
  $('gramm').textContent = letzter[1].toLocaleString('de', { minimumFractionDigits: 1 });
  const ab = aufnahme ? aufnahme.start : performance.now() - 30_000;
  const dauer = Math.max(30_000, performance.now() - ab);
  const sicht = punkte.filter(([t]) => t >= ab);
  const max = Math.max(10, ...sicht.map(([, g]) => g));
  $('linie').setAttribute('points', sicht.map(([t, g]) => `${((t - ab) / dauer) * 600},${198 - (Math.max(0, g) / max) * 190}`).join(' '));
  $('achse').textContent = `${aufnahme ? `Aufnahme läuft seit ${Math.round((performance.now() - ab) / 1000)} s` : 'Letzte 30 s'}, oben ${Math.round(max)} g`;
}

// Alle 10 s den Takt festhalten, auch im Hintergrund.
setInterval(() => {
  if (!geraet?.gatt.connected) return;
  const jetzt = performance.now();
  const proSekunde = (takt.anzahl / ((jetzt - takt.seit) / 1000)).toFixed(1);
  const luecke = Math.round(takt.luecke);
  $('takt').textContent = `${proSekunde} Werte pro Sekunde, größte Lücke ${luecke} ms`;
  log('Takt', { proSekunde, groessteLueckeMs: luecke, sichtbar: document.visibilityState });
  takt = { anzahl: 0, luecke: 0, seit: jetzt };
}, 10_000);

document.addEventListener('visibilitychange', () => {
  log('Sichtbarkeit', { sichtbar: document.visibilityState });
  if (geraet?.gatt.connected) wachBleiben();
});

zeigeStatus('nicht verbunden', false);
zeichne();
vonSelbst();
