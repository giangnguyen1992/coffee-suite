// PROTOTYP. Drei Ansichten für den laufenden Shot, dazu die Handy-Ansicht ohne Messwerte.
// Alle zeigen als Geist mit, wo der Vergleichs-Shot zur gleichen Sekunde war.
const geist = (f) => `<div class="geist" aria-hidden="true">${fig(f, 'wartet')}</div>`;
const einmal = (el, s) => { if (el && el.dataset.s !== s) { el.dataset.s = s; el.textContent = s; } };
const SHOT = {
  voll: { name: 'A: Volllaufen', satz: 'Nur Gramm und Sekunden. Kurven erst auf Tipp.',
    html: (c) => `<div class="s-voll"><div class="texte"><p class="gramm"><b class="g">0,0</b><small> g</small></p><p class="sek"><b class="t">0</b><small> s</small></p></div>
      ${c.vgl ? geist(c.figur) : ''}<div class="schwimmer">${fig(c.figur, 'laeuft')}</div><div class="see">${welle}</div>
      <div class="texte nass" aria-hidden="true"><p class="gramm"><b class="g">0,0</b><small> g</small></p><p class="sek"><b class="t">0</b><small> s</small></p></div>
      <div class="seil"><b>Ziel ${zahl(c.ziel, 0)} g</b></div><div class="oben"><h1 class="spruch" tabindex="-1"></h1></div>
      <button class="knopf still kurvenknopf" data-tun="kurven"><span>${c.auf ? 'Kurven weg' : 'Kurven'}</span></button>${c.auf ? `<div class="tafel kurventafel">${legende('Jetzt', c.vgl && 'Bester bisher')}${(c.gr = graph({ w: 560, h: 520, vgl: c.vgl, ziel: c.ziel, schrift: 24 })).html}</div>` : ''}</div>`,
    zeig(el, c, m, H) {
      const y = (g) => H * (1.02 - (g / c.ziel) * 0.8), h = y(m.g);
      el.querySelector('.see').style.transform = `translateY(${h}px)`; el.querySelector('.nass').style.clipPath = `inset(${Math.max(0, h + 6)}px 0 0 0)`;
      el.querySelector('.schwimmer').style.transform = `translateY(${h}px)`;
      const g = el.querySelector('.geist'); if (g) g.style.transform = `translateY(${y(m.vg)}px)`;
      if (c.gr && c.auf) c.gr.zeig(c.k, m.t);
    } },
  berg: { name: 'B: Kaffeeberg', satz: 'Der Kaffee malt die Kurve selbst, die Figur steht obendrauf.',
    html: (c) => `<div class="s-berg"><svg class="berg" preserveAspectRatio="none" viewBox="0 0 1000 1000" aria-hidden="true"><path class="flaeche"/><path class="spur-alt" vector-effect="non-scaling-stroke"/></svg>
      <div class="seil"><b>Ziel ${zahl(c.ziel, 0)} g</b></div>${c.vgl ? geist(c.figur) : ''}<div class="schwimmer">${fig(c.figur, 'laeuft')}</div>
      <div class="oben"><h1 class="spruch" tabindex="-1"></h1><div class="werte"><p class="gramm"><b class="g">0,0</b><small> g</small></p><p class="sek"><b class="t">0</b><small> s</small></p><p class="sek"><b class="f">0,0</b><small> g/s</small></p></div></div>
      <div class="fahrplan"><svg preserveAspectRatio="none" viewBox="0 0 1000 100" aria-hidden="true"><defs><pattern id="fpm" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V9" class="schraffur"/></pattern></defs><path class="soll" vector-effect="non-scaling-stroke"/></svg><i class="nadel"></i><p>Druck, geplant: <b class="phase"></b></p></div></div>`,
    zeig(el, c, m, H, B) {
      const T = Math.max(34, (c.vgl?.ende ?? 0) + 3), x = (t) => (t / T) * 1000, y = (g) => 860 - (g / c.ziel) * 560;
      if (!c.gemalt) { c.gemalt = 1; if (c.vgl) el.querySelector('.spur-alt').setAttribute('d', linie(c.vgl.w, 'g', x, y)); el.querySelector('.fahrplan .soll').setAttribute('d', 'M' + DRUCK.map(([t, p]) => `${x(t)} ${100 - p * 10}`).join('L') + `V100H0Z`); }
      const n = Math.floor(m.t * 10) + 1;
      if (n !== c.n) { c.n = n; el.querySelector('.flaeche').setAttribute('d', `${linie([...c.k.w.slice(0, n), m], 'g', x, y)}V1000H0Z`); }
      const q = (s, t, g) => { const e = el.querySelector(s); if (e) e.style.transform = `translate(${(x(t) / 1000) * B}px, ${(y(g) / 1000) * H}px)`; };
      q('.schwimmer', m.t, m.g); q('.geist', Math.min(m.t, c.vgl?.ende ?? 0), m.vg);
      el.querySelector('.nadel').style.transform = `translateX(${(x(m.t) / 1000) * B}px)`;
      einmal(el.querySelector('.phase'), m.t < 7 ? '3 bar, vorbrühen' : m.t < 10 ? 'steigt auf 9 bar' : m.t < 20 ? '9 bar' : m.t < 30 ? 'fällt auf 6 bar' : '6 bar');
    } },
  tafel: { name: 'C: Messtafel', satz: 'Links Zahl und Figur, rechts dauerhaft alle Kurven.',
    html: (c) => `<div class="s-tafel"><div class="links"><h1 class="spruch" tabindex="-1"></h1><p class="gramm"><b class="g">0,0</b><small> von ${zahl(c.ziel, 0)} g</small></p><p class="paar"><span><b class="t">0</b><small> s</small></span><span><b class="f">0,0</b><small> g/s</small></span></p>
      <div class="becken"><div class="schwimmer">${fig(c.figur, 'laeuft')}</div><div class="see">${welle}</div></div></div>
      <div class="tafel kurventafel">${legende('Jetzt', c.vgl && 'Bester bisher')}${(c.gr = graph({ w: 700, h: 660, vgl: c.vgl, ziel: c.ziel, schrift: 28 })).html}</div></div>`,
    zeig(el, c, m) { c.gr.zeig(c.k, m.t); const h = el.querySelector('.becken').clientHeight * (0.92 - (m.g / c.ziel) * 0.5); for (const s of ['.see', '.schwimmer']) el.querySelector(s).style.transform = `translateY(${h}px)`; } },
  handy: { html: (c) => `<div class="s-voll s-handy"><div class="oben"><h1 class="spruch" tabindex="-1"></h1><p>Gramm und Zeit siehst du am Tablet in der Küche.</p></div><div class="schwimmer">${fig(c.figur, 'laeuft')}</div><div class="see">${welle}</div></div>`,
    zeig(el, c, m, H) { const h = H * 0.62; for (const s of ['.see', '.schwimmer']) el.querySelector(s).style.transform = `translateY(${h}px)`; } },
};
// Schließt sich nach 10 s von selbst. Wer etwas ändert, bekommt die Zeit neu. Ein Tipp daneben geht sofort weiter.
const fertigTafel = (c) => `<div class="daneben" data-tun="shotfertig"><div class="fertig-tafel" data-tun="nix">${konfetti(20)}<h2>Geschafft!</h2><div class="stell">${[['gramm', 'g', zahl(c.gramm, 0)], ['sek', 's', c.sek]].map(([k, e, w]) => `<div><button data-tun="stell:${k}:-1" aria-label="weniger">−</button><p><b>${w}</b><small> ${e}</small></p><button data-tun="stell:${k}:1" aria-label="mehr">+</button></div>`).join('')}</div>
  <div class="knoepfe"><p class="uhrband"><i></i><span>Ich merk’s mir von allein</span></p>${knopf('shotpech', 'Verunglückt', 'klein')}</div></div></div>`;
