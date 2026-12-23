// PROTOTYP. Zeigt, dass Daten und Darstellung getrennt sind: eine Messreihe, zwei Anzeigen mit eigenem Zeiger. Man kann die Waage stottern lassen oder ein Bild einfrieren, das Ergebnis bleibt gleich.
const LIVE = (() => {
  let l = null; const neu = (z) => {
    const v = 34, k = simuliere(34.4, 28, 41), reihe = messreihe(), vgl = kurve(vergleich('giang', 'flat')), eins = (ruhigeFassung) => ({ p: 'giang', g: 'flat', figur: person('giang').figur, ziel: v, vgl, k, reihe, lauf: nachlauf(reihe, 4), fassung: z.fassung, ruhig: ruhigeFassung, teil: {}, uhr: 0 });
    return { k, reihe, waage: waage(k.w, 4), a: eins(ruhig()), b: eins(true), starr: false, wenig: false, bilder: 0, summe: 0 };
  };
  const schalter = (tun, text, an) => `<button class="knopf klein" data-tun="${tun}" aria-pressed="${an}"><span>${text}</span></button>`;
  SCREENS.live = (z) => { l ??= neu(z);
    const kasten = (id, titel, c, unten) => `<section class="anzeige"><h2>${titel}</h2><div class="fenster"><div class="gross-bild" id="live-${id}">${SHOT.berg.html(c).replace(/data-gleit="[^"]*"/, '')}</div></div><div class="knoepfe">${unten}</div></section>`;
    return `<div class="live"><section class="quelle"><h2>Waage</h2><canvas id="live-roh" aria-label="Rohe Messwerte"></canvas><div class="knoepfe">${schalter('live:stottert', 'Bluetooth stottert', l.waage.stottert)}</div>
      <h2>Messreihe</h2><dl class="riege"><div><dt>Messwerte</dt><dd id="live-n">0</dd></div><div><dt>Gewicht</dt><dd id="live-g">0</dd></div><div><dt>Zeit</dt><dd id="live-t">0</dd></div></dl><p id="live-ende"></p></section>
      ${kasten('a', 'Anzeige: bewegt', l.a, schalter('live:starr', 'Bild einfrieren', l.starr) + schalter('live:wenig', 'Nur 8 Bilder/s', l.wenig))}${kasten('b', 'Anzeige: ruhig', l.b, '<p>Eigener Zeiger, dieselben Zahlen</p>')}</div>`; };
  const frisch = (c) => Object.assign(c, { gemalt: 0, teil: {}, stift: null, crema: null, tick: -1, zg: null, zt: null, zf: null, zs: null });
  return {
    beginne(z) { l = neu(z); }, danach() { frisch(l.a); frisch(l.b); l.roh = 0; },
    schalte(k) { if (k === 'stottert') l.waage.stottert = !l.waage.stottert; else l[k] = !l[k]; for (const b of document.querySelectorAll('.live [data-tun^=live]')) b.setAttribute('aria-pressed', String({ stottert: l.waage.stottert, starr: l.starr, wenig: l.wenig }[b.dataset.tun.slice(5)])); },
    tick(dt, z) {
      if (!l || !document.querySelector('.live')) return; const R = z.rem, q = (id) => document.getElementById(`live-${id}`);
      l.waage.tick(dt, l.reihe.melde); if (l.waage.leer) l.reihe.schliesse();
      for (const [id, c] of [['a', l.a], ['b', l.b]]) {
        c.uhr += dt; if (id === 'a' && l.starr) continue; if (id === 'a' && l.wenig && (l.summe += dt) < 0.125) continue; const s = id === 'a' && l.wenig ? l.summe : dt; if (id === 'a') l.summe = 0;
        c.lauf.tick(s, l.waage.t); zeigeShot(q(id), c, 76 * R, 128 * R, R, c.uhr);
      }
      const roh = q('roh'), w = l.reihe.werte, k = roh.getContext('2d'), B = roh.clientWidth, H = roh.clientHeight; if (roh.width !== B * 2 || !l.roh) { roh.width = B * 2; roh.height = H * 2; l.roh = 0; }
      k.setTransform(2, 0, 0, 2, 0, 0); k.fillStyle = getComputedStyle(roh).color; for (; l.roh < w.length; l.roh++) { const p = w[l.roh]; k.beginPath(); k.arc((p.t / 32) * B, H - 6 - (p.g / 36) * (H - 14), 2, 0, 7); k.fill(); }
      einmal(q('n'), String(w.length)); einmal(q('g'), `${zahl(l.reihe.stand(99).g)} g`); einmal(q('t'), `${zahl(l.reihe.ende, 0)} s`);
      einmal(q('ende'), l.reihe.fertig ? `Gespeichert: ${zahl(l.reihe.letzter.g)} g in ${Math.floor(l.k.dauer)} s` : '');
    },
  };
})();
// Alle sechs Stimmungen an einer Figur, zum Durchtippen
const STIMMUNG = { wartet: 'Wartet', laeuft: 'Shot läuft', fragt: 'Duell-Frage', sieg: 'Duell gewonnen', pech: 'Verunglückt', schlaeft: 'Tablet ruht' };
SCREENS.stimmungen = (z) => `<section class="probe"><button data-tun="probefigur" aria-label="Andere Figur">${fig(z.probe, z.stimmung, '', 'figur-probe')}</button><h1 tabindex="-1">${STIMMUNG[z.stimmung]}</h1></section><footer class="fuss">${guss(6)}<div class="sechs">${Object.entries(STIMMUNG).map(([k, n]) => `<button class="knopf klein" data-tun="stimmung:${k}" aria-pressed="${z.stimmung === k}"><span>${n}</span></button>`).join('')}</div></footer>`;
