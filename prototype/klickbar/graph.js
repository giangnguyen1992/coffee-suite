// PROTOTYP. Eigenes SVG, keine Bibliothek. Drei Felder übereinander mit einer Zeitachse.
// Die Farbe sagt, welcher Shot: kräftig = dieser, blass = Vergleichs-Shot. Der geplante Druck ist gestrichelt und schraffiert.
const linie = (w, k, sx, sy, schritt = 2) => 'M' + w.filter((_, i) => i % schritt === 0 || i === w.length - 1).map((p) => `${sx(p.t).toFixed(1)} ${sy(p[k]).toFixed(1)}`).join('L');
let graphNr = 0;
function graph({ w, h, vgl, ziel, bis = 36, teile = [5, 2.6, 2.2], schrift = 26, eigen }) {
  const id = `g${++graphNr}`, l = 4, r = schrift * 2.6, unten = schrift * 1.6, luft = schrift * 1.75, T = Math.max(bis, vgl?.ende ?? 0), sx = (t) => l + (t / T) * (w - l - r);
  const summe = teile.reduce((a, b) => a + b), frei = h - unten - luft * teile.length; let y = 0;
  const spitze = (k, f) => Math.max(0, ...[vgl, eigen].filter(Boolean).flatMap((c) => c.w.map((m) => m[k]))) * f; const [G, F, D] = teile.map((x, i) => { const o = y + luft, hh = (frei * x) / summe, max = [Math.max(ziel * 1.12, spitze('g', 1.06)), Math.max(3.2, spitze('f', 1.05)), 10][i]; y = o + hh; return { o, u: y, sy: (q) => o + hh - (Math.min(q, max) / max) * hh }; });
  const soll = 'M' + DRUCK.map(([t, p]) => `${sx(t).toFixed(1)} ${D.sy(p).toFixed(1)}`).join('L'), ende = sx(DRUCK.at(-1)[0]);
  const html = `<svg class="graph" id="${id}" viewBox="0 0 ${w} ${h}" style="--s:${schrift}px" role="img" aria-label="Gewicht und Durchfluss gemessen, Druck geplant, über die Zeit">
    <defs><pattern id="${id}m" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V9" class="schraffur"/></pattern></defs>
    ${[10, 20, 30].filter((t) => t < T).map((t) => `<path class="gitter" d="M${sx(t)} ${G.o}V${D.u}"/><text x="${sx(t)}" y="${h - 6}" text-anchor="middle">${t}${t === 30 ? ' s' : ''}</text>`).join('')}
    ${[G, F, D].map((b) => `<path class="basis" d="M${l} ${b.u}H${w - r}"/>`).join('')}
    <path d="${soll}V${D.u}H${l}Z" fill="url(#${id}m)"/><path class="soll" d="${soll}"/><text class="wert" x="${w - r + 10}" y="${D.sy(9) + schrift * 0.35}">9 bar</text>
    <path class="ziel" d="M${l} ${G.sy(ziel)}H${w - r}"/><text class="wert" x="${w - r + 10}" y="${G.sy(ziel) + schrift * 0.35}">${zahl(ziel, 0)} g</text>
    ${vgl ? `<path class="alt" d="${linie(vgl.w, 'g', sx, G.sy)}"/><path class="alt" d="${linie(vgl.w, 'f', sx, F.sy)}"/>` : ''}
    <path class="neu ng"/><path class="neu nf"/><path class="jetzt"/><circle class="pg" r="${schrift * 0.38}"/><circle class="pf" r="${schrift * 0.38}"/>
    <text class="titel" x="${l}" y="${G.o - schrift * 0.45}">Gewicht</text><text class="titel" x="${l}" y="${F.o - schrift * 0.45}">Durchfluss</text><text class="titel" x="${l}" y="${D.o - schrift * 0.45}">Druck <tspan class="leise">geplant, nicht gemessen</tspan></text></svg>`;
  return { id, html, T, zeig(k, t, svg = document.getElementById(id), marke = true) { // zeichnet bis zur Sekunde t
    const n = Math.min(k.w.length, Math.floor(t * 10) + 1), teil = k.w.slice(0, n), m = teil.at(-1), q = (x) => svg.querySelector(x);
    q('.ng').setAttribute('d', linie(teil, 'g', sx, G.sy)); q('.nf').setAttribute('d', linie(teil, 'f', sx, F.sy));
    q('.pg').setAttribute('transform', `translate(${sx(m.t)} ${G.sy(m.g)})`); q('.pf').setAttribute('transform', `translate(${sx(m.t)} ${F.sy(m.f)})`);
    if (!marke) q('.pf').style.display = 'none';
  }, sekunde: (x) => ((x - l) / (w - l - r)) * T, sx, G, D };
}
const legende = (neu, alt) => `<p class="legende"><span><i></i>${neu}</span>${alt ? `<span><i class="a"></i>${alt}</span>` : ''}</p>`;
// Mit Finger oder Maus ablesen
function ablesbar(el, g, k, vgl, ziel) {
  const svg = el.querySelector('.graph'), j = svg.querySelector('.jetzt'), raus = el.querySelector('.ablesen'), leer = raus.innerHTML;
  const zeige = (e) => {
    const b = svg.getBoundingClientRect(), t = Math.max(0, Math.min(k.ende, g.sekunde(((e.clientX - b.left) / b.width) * svg.viewBox.baseVal.width)));
    const a = k.w[Math.min(k.w.length - 1, Math.round(t * 10))], v = vgl?.w[Math.min(vgl.w.length - 1, Math.round(t * 10))];
    j.setAttribute('d', `M${g.sx(t)} ${g.G.o}V${g.D.u}`);
    raus.innerHTML = `<b>${zahl(t, 0)} s</b> ${zahl(a.g)} g, ${zahl(a.f)} g/s${v ? ` <span class="leise">Vergleich ${zahl(v.g)} g, ${zahl(v.f)} g/s</span>` : ''}`;
  };
  svg.addEventListener('pointermove', zeige); svg.addEventListener('pointerdown', zeige);
  svg.addEventListener('pointerleave', () => { j.removeAttribute('d'); raus.innerHTML = leer; });
}
