// PROTOTYP. Der laufende Shot als Kaffeeberg (#22). Liest nur { t, g, f } aus der Messreihe und schreibt nie zurück.
// Zwei Fassungen: surf (der Kaffee ist eine Welle, die Figur reitet auf der Kante) und giess (ein Siebträger malt den Berg, der Strahl ist so dick wie der Durchfluss).
const HUB = 0.46; // Anteil der Höhe bis zum Ziel. Darüber bleibt Platz, damit Figur und Siebträger nie vor den Zahlen stehen.
const einmal = (el, s) => { if (el && el.dataset.s !== s) { el.dataset.s = s; el.textContent = s; } };
const blass = (k, seite) => { const b = KOERPER[k]; return `<svg class="fig" viewBox="0 0 220 236" aria-hidden="true">${b.svg('#fff6ea', '#dcd0ee')}<path d="M62 196q12 24 24 6t24 6t24 -6t24 2l-6 -30H66Z" fill="#fff6ea"/>${gesicht(b.g, 'wartet', '#fff6ea')}</svg>`; };
const SIEB = '<svg class="siebtraeger" viewBox="-130 -60 200 110" aria-hidden="true"><path d="M-122 -22H-46" stroke="#6d2f1c" stroke-width="22" stroke-linecap="round"/><path d="M-46 -40H52V-14Q46 14 14 18H-10Q-40 14 -46 -14Z" fill="#8f9ac4"/><path d="M26 -40H52V-14Q46 14 14 18H4Q28 0 26 -40Z" fill="#6f7aa8"/><rect x="-54" y="-54" width="114" height="22" rx="10" fill="#6f7aa8"/><path d="M-8 16H12V34H-8Z" fill="#6f7aa8"/></svg>';
const SHOT = {
  berg: {
    html: (c) => `<div class="s-berg f-${c.fassung} ${c.ruhig ? 'steht' : ''}"><canvas class="berg" aria-hidden="true"></canvas><svg class="berg" preserveAspectRatio="none" viewBox="0 0 1000 1000" aria-hidden="true"><path class="spur-alt" vector-effect="non-scaling-stroke"/></svg>
      <div class="seil"><b>Ziel ${zahl(c.ziel, 0)} g</b></div>${c.vgl ? `<i class="geistpunkt" aria-hidden="true"></i>${c.ruhig ? '' : `<div class="geist" aria-hidden="true">${blass(c.figur)}</div>`}` : ''}
      ${c.ruhig ? '<i class="bergpunkt" aria-hidden="true"></i>' : ''}<div class="schwimmer" data-solo>${fig(c.figur, c.fertig ? 'sieg' : 'laeuft', '', `figur-${c.p}`)}</div>${c.fassung === 'giess' && !c.ruhig ? `<div class="kanne" aria-hidden="true">${SIEB}</div>` : ''}
      <div class="oben"><h1 class="spruch" tabindex="-1"></h1><div class="werte"><p class="gramm"><b class="g">0,0</b><small> g</small></p><p class="sek"><b class="t">0</b><small> s</small></p><p class="sek"><b class="f">0,0</b><small> g/s</small></p></div></div>
      <div class="fahrplan"><svg preserveAspectRatio="none" viewBox="0 0 1000 100" aria-hidden="true"><defs><pattern id="fpm" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V9" class="schraffur"/></pattern></defs><path class="soll" vector-effect="non-scaling-stroke"/></svg><i class="nadel"></i><p>Druck, geplant: <b class="phase"></b></p></div></div>`,
    zeig(el, c, m, H, B, R, uhr) {
      const q = (s) => (c.teil[s] ??= el.querySelector(s)), setz = (s, x, y, mehr = '') => { const e = q(s); if (e) e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)${mehr}`; };
      // Läuft ein Shot länger als erwartet, rückt die Zeitachse weich nach
      const grund = Math.max(34, (c.vgl?.ende ?? 0) + 3); c.T ??= c.Tz = grund; if (m.t > c.Tz * 0.95) c.Tz += 8;
      const neuT = Math.abs(c.Tz - c.T) > 0.05; if (neuT) c.T += (c.Tz - c.T) * (c.ruhig ? 1 : 0.12);
      const T = c.T, x = (t) => (t / T) * B, boden = 0.86 * H, y = (g) => boden - (g / c.ziel) * HUB * H, alles = !c.gemalt || neuT;
      if (alles) { const mx = (t) => (t / T) * 1000, my = (g) => (0.86 - (g / c.ziel) * HUB) * 1000; if (c.vgl) q('.spur-alt').setAttribute('d', linie(c.vgl.w, 'g', mx, my)); q('.fahrplan .soll').setAttribute('d', `M${DRUCK.map(([t, p]) => `${mx(t)} ${100 - p * 10}`).join('L')}H${mx(Math.max(30, T))}V100H0Z`); }
      const X = x(m.t), Y = y(m.g), kraft = c.ruhig ? 0 : Math.min(1, m.f / 1.4), surf = c.fassung === 'surf', hub = kraft * (surf ? 1.5 : 0.5) * R;
      const welle = (s) => hub * Math.exp(-s / (7 * R)) * Math.cos(s / (2.1 * R) - uhr * (surf ? 5 : 9));
      // Gemalt wird pro Bild nur der Streifen an der Kante, der Berg dahinter bleibt stehen
      const L = q('canvas'), d = Math.min(devicePixelRatio || 1, 1.5); if (alles && (L.width !== Math.round(B * d) || L.height !== Math.round(H * d))) { L.width = Math.round(B * d); L.height = Math.round(H * d); }
      const k = (c.stift ??= L.getContext('2d')), x0 = alles ? 0 : Math.max(0, Math.floor((X - 30 * R) * d) / d), ob = Y - welle(0);
      if (!c.gemalt) { c.kaffee = getComputedStyle(L).color; c.gemalt = 1; }
      k.setTransform(d, 0, 0, d, 0, 0); k.clearRect(x0, 0, B - x0, H); k.save(); k.beginPath(); k.rect(x0, 0, B - x0, H); k.clip();
      const flaeche = new Path2D(), haut = new Path2D(), schritt = Math.max(3, 0.5 * R); let erst = true;
      for (let px = x0 - schritt; px < X; px += schritt) { const w = c.lauf.stand(Math.max(0, (px / B) * T)), py = y(w.g) - welle(X - px); if (erst) { flaeche.moveTo(px, boden + 4); flaeche.lineTo(px, py); haut.moveTo(px, py); erst = false; } else { flaeche.lineTo(px, py); haut.lineTo(px, py); } }
      flaeche.lineTo(X, ob); haut.lineTo(X, ob);
      const hoch = boden - ob, br = c.ruhig ? 0 : Math.min((surf ? 3 + 5.5 * kraft : 2.6) * R, Math.max(0, hoch) * 1.1);
      if (br > 1) { if (surf) { const kx = X + br, ky = ob + br * 0.62; flaeche.bezierCurveTo(X + br * 0.45, ob - br * 0.2 * kraft, kx + br * 0.1, ob + br * 0.06, kx, ky); flaeche.bezierCurveTo(X + br * 0.86, ob + br * 0.36, X + br * 0.42, ob + br * 0.5, X + br * 0.5, Math.min(boden, ob + br * 1.15)); haut.bezierCurveTo(X + br * 0.45, ob - br * 0.2 * kraft, kx + br * 0.1, ob + br * 0.06, kx, ky); flaeche.quadraticCurveTo(X + br * 0.56, boden - (boden - ob) * 0.15, X + br * 0.9, boden + 4); } else flaeche.bezierCurveTo(X + br * 0.7, ob, X + br * 0.8, boden - hoch * 0.4, X + br, boden + 4); } else flaeche.lineTo(X, boden + 4);
      flaeche.closePath(); k.fillStyle = c.kaffee; k.fill(flaeche);
      // Crema: erst dunkel, zum Ende hin blond
      const farbe = (c.crema && !alles ? c.crema : (c.crema = (() => { const v = k.createLinearGradient(x(5), 0, x(30), 0); v.addColorStop(0, '#a85a2c'); v.addColorStop(0.5, '#d08a4a'); v.addColorStop(1, '#f0c078'); return v; })()));
      if (m.g > 0.15) { k.save(); k.clip(flaeche); k.strokeStyle = farbe; k.lineWidth = 2 * R * Math.min(1, m.g / 2); k.lineJoin = 'round'; k.stroke(haut); k.restore(); }
      const sx = surf ? X : X - 9.5 * R, winkel = Math.atan2(y(c.lauf.stand(Math.max(0, m.t - 1)).g) - Y, x(1)) * 57.3, lauf = m.g < 0.3 && !c.ruhig;
      if (c.fassung === 'giess' && !c.ruhig) { // Strahl vom Auslauf bis zur Kante, bei wenig Durchfluss nur Tropfen
        const oben = Y - 13.5 * R, unten = ob + 0.6 * R; k.strokeStyle = k.fillStyle = c.kaffee; k.lineCap = 'round';
        if (m.f > 0.3) { k.lineWidth = (0.35 + m.f * 0.55) * R; k.beginPath(); k.moveTo(X, oben); for (let i = 1; i <= 8; i++) k.lineTo(X + Math.sin(uhr * 14 + i * 1.3) * 0.11 * R * i * 0.5, oben + ((unten - oben) * i) / 8); k.stroke(); }
        else if (m.t > 3.5 && !c.fertig) { const p = (uhr * 1.5) % 1; k.beginPath(); k.ellipse(X, oben + (Math.min(unten, boden) - oben) * p * p, 0.45 * R, 0.75 * R, 0, 0, 7); k.fill(); }
        setz('.kanne', X, oben, ` rotate(${(Math.sin(uhr * 2.2) * 2 * kraft).toFixed(2)}deg)`);
      }
      k.restore();
      if (c.ruhig) { setz('.schwimmer', x(2.6), boden); setz('.bergpunkt', X, Y); }
      else { const fuss = surf ? ob : y(c.lauf.stand(Math.max(0, (sx / B) * T)).g) - welle(X - sx), trippel = lauf ? Math.abs(Math.sin(uhr * 7)) * 0.7 * R : 0; setz('.schwimmer', Math.max(8 * R, sx), (sx < 8 * R ? boden : fuss) - trippel, ` rotate(${(lauf ? Math.sin(uhr * 7) * 3 : surf ? -winkel * 0.45 * kraft + Math.sin(uhr * 2.4) * 5 * kraft : Math.sin(uhr * 2) * 2 * kraft).toFixed(2)}deg)`); }
      if (c.vgl) { // Der Punkt sitzt genau, der Geist schwebt daneben und weicht aus, wenn beide gleichauf sind
        const gt = Math.min(m.t, c.vgl.ende), gx = x(gt), gy = y(m.vg), nah = 1 - Math.min(1, Math.abs(gy - ob) / (17 * R)), sinn = surf ? -1 : 1;
        setz('.geistpunkt', gx, gy); setz('.geist', Math.max(7 * R, gx + sinn * (1.2 + 13.5 * nah) * R), gy - (1.6 + Math.sin(uhr * 1.9) * 0.7) * R, ` rotate(${(Math.sin(uhr * 1.3) * 4).toFixed(2)}deg)`);
        const blick = Math.sign(Math.round((ob - gy) / (4 * R))); if (c.blick !== blick && q('.geist')) { c.blick = blick; q('.geist').style.setProperty('--bx', `${-sinn * 5}px`); q('.geist').style.setProperty('--by', `${blick * 6}px`); }
      }
      setz('.nadel', X, 0);
      einmal(q('.phase'), m.t < 7 ? '3 bar, vorbrühen' : m.t < 10 ? 'steigt auf 9 bar' : m.t < 20 ? '9 bar' : m.t < 30 ? 'fällt auf 6 bar' : '6 bar');
    } },
  handy: { html: (c) => `<div class="s-voll s-handy"><div class="oben"><h1 class="spruch" tabindex="-1"></h1><p>Gramm und Zeit siehst du am Tablet in der Küche.</p></div><div class="schwimmer" data-solo>${fig(c.figur, 'laeuft', '', `figur-${c.p}`)}</div><div class="see">${welle}</div></div>`,
    zeig(el, c, m, H) { const h = H * 0.62; for (const s of ['.see', '.schwimmer']) el.querySelector(s).style.transform = `translateY(${h}px)`; } },
};
// Schreibt Zahlen und Bild. Die Zahlen wechseln höchstens zehnmal pro Sekunde.
function zeigeShot(el, c, H, B, R, uhr, handy) {
  const s = c.lauf.wert, m = { ...s, vg: c.vgl ? c.vgl.w[Math.min(c.vgl.w.length - 1, Math.floor(s.t * 10))].g : 0 };
  (handy ? SHOT.handy : SHOT.berg).zeig(el, c, m, H, B, R, uhr);
  const i = Math.floor(m.t * 10); if (c.tick === i && !c.fertig) return m; c.tick = i;
  einmal(c.zg ??= el.querySelector('.g'), zahl(m.g)); einmal(c.zt ??= el.querySelector('.t'), zahl(Math.floor(Math.min(m.t, c.k.dauer)), 0)); einmal(c.zf ??= el.querySelector('.f'), zahl(m.f));
  const n = person(c.p).name;
  einmal(c.zs ??= el.querySelector('.spruch'), c.fertig ? '' : handy ? `${n}s ${getraenk(c.g).name} läuft` : m.g < 0.3 ? 'Gleich tropft’s …' : m.g > c.ziel * 0.85 ? 'Fast voll!' : m.vg && Math.abs(m.g - m.vg) > 1.5 ? (m.g > m.vg ? 'Schneller als dein Geist!' : 'Dein Geist ist schneller!') : `Läuft, ${n}!`);
  return m;
}
// Schließt sich nach 10 s von selbst. Wer etwas ändert, bekommt die Zeit neu. Ein Tipp daneben geht sofort weiter.
// Ruhige Fassung: statt des schrumpfenden Balkens zehn Bohnen, jede Sekunde verschwindet eine.
const uhrband = () => (ruhig() ? `<p class="uhrband zehn"><span class="bohnen" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<i class="darf" style="--n:${10 - i}"></i>`).join('')}</span><span>Ich merk’s mir von allein</span></p>` : '<p class="uhrband"><i></i><span>Ich merk’s mir von allein</span></p>');
const fertigTafel = (c) => `<div class="daneben" data-tun="shotfertig"><div class="fertig-tafel" data-tun="nix"><h2>Geschafft!</h2><div class="stell">${[['gramm', 'g', zahl(c.gramm, 0)], ['sek', 's', c.sek]].map(([k, e, w]) => `<div><button data-tun="stell:${k}:-1" aria-label="weniger">−</button><p><b>${w}</b><small> ${e}</small></p><button data-tun="stell:${k}:1" aria-label="mehr">+</button></div>`).join('')}</div>
  <div class="knoepfe">${uhrband()}${knopf('shotpech', 'Verunglückt', 'klein')}</div></div></div>`;
