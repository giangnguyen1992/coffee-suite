// PROTOTYP. Nur Hilfen. Aufbau und Aussehen gehören den Varianten.
const VARIANTEN = {};
const zahl = (n, k = 1) => n.toFixed(k).replace('.', ',');
// Ziffern gleich breit setzen, damit laufende Werte nicht zittern
const ziffern = (s) => [...s].map((c) => (/\d/.test(c) ? `<b class="z">${c}</b>` : c)).join('');
const setze = (el, s) => { if (el && el.dataset.s !== s) { el.dataset.s = s; el.innerHTML = ziffern(s); } };

const ICONS = {
  bohne: '<ellipse cx="12" cy="12" rx="6.2" ry="9" transform="rotate(32 12 12)"/><path d="M8 18.5c1-3.5 6.500-6 7.700-13" fill="none"/>',
  muehle: '<path d="M6 3h12l-2.500 6h-7z"/><path d="M8.500 9h7v4h-7z"/><path d="M7.500 13h9l1 8h-11z"/><path d="M15.500 11h5" fill="none"/>',
  temp: '<path d="M14.500 13.500V5.500a2.500 2.500 0 0 0-5 0v8a4.500 4.500 0 1 0 5 0z"/><path d="M12 9v8" fill="none"/>',
  waage: '<path d="M3 15h18v5H3z"/><path d="M5 11h14v4H5z"/><path d="M12 11V5M9 5h6" fill="none"/>',
  tropfen: '<path d="M12 3c4 5.200 6 8 6 11a6 6 0 0 1-12 0c0-3 2-5.800 6-11z"/>',
  uhr: '<circle cx="12" cy="13.500" r="7.500"/><path d="M12 9.500v4l2.500 2M12 6V3M9.500 3h5" fill="none"/>',
  plus: '<path d="M12 4v16M4 12h16" fill="none"/>',
};
const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// Drei Bänder übereinander mit gemeinsamer Zeitachse. Gewicht und Durchfluss sind gemessen
// und enden bei „jetzt“, der geplante Druck ist von Anfang an ganz zu sehen.
function diagramm(svg, { w, h, l = 0, r = 0, unten = 34, luft = 44, teile = [5, 2.4, 2.4], ziel, texte = {} }) {
  const T = 34, sx = (t) => l + (t / T) * (w - l - r);
  const summe = teile.reduce((a, b) => a + b), frei = h - unten - luft * 3;
  let y = 0;
  const band = teile.map((x, i) => {
    const hoehe = (frei * x) / summe, oben = y + luft;
    y = oben + hoehe;
    const max = [44, 3, 10][i];
    return { oben, unten: y, sy: (v) => y0(oben, hoehe, v / max) };
  });
  function y0(o, hh, q) { return o + hh - q * hh; }
  const [G, F, D] = band;
  const soll = DRUCK_SOLL.map(([t, p]) => `${sx(t).toFixed(1)} ${D.sy(p).toFixed(1)}`);
  const sollLinie = 'M' + soll.join('L');
  const id = svg.id;
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
  svg.innerHTML = `
    <defs><pattern id="${id}-m" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V10" class="schraffur"/></pattern></defs>
    ${[0, 5, 10, 15, 20, 25, 30].map((t) => `<path class="gitter" d="M${sx(t)} ${G.oben}V${D.unten}"/>${t % 10 ? '' : `<text class="achse" x="${sx(t)}" y="${h - 6}" text-anchor="${t ? 'middle' : 'start'}">${t}${t ? '' : ' s'}</text>`}`).join('')}
    ${band.map((b) => `<path class="boden" d="M${l} ${b.unten}H${w - r}"/>`).join('')}
    <path class="soll-flaeche" d="${sollLinie}V${D.unten}H${sx(0)}Z" fill="url(#${id}-m)"/>
    <path class="soll-linie" d="${sollLinie}"/>
    <path class="g-flaeche"/><path class="f-flaeche"/>
    <path class="ziel" d="M${l} ${G.sy(ziel)}H${w - r}"/>
    <path class="g-linie"/><path class="f-linie"/>
    <path class="jetzt"/>
    <circle class="g-punkt" r="8"/><circle class="f-punkt" r="8"/>
    <text class="titel t-g" x="${l}" y="${G.oben - 12}">${texte.g ?? 'Gewicht'}</text>
    <text class="titel t-f" x="${l}" y="${F.oben - 12}">${texte.f ?? 'Durchfluss'}</text>
    <text class="titel t-d" x="${l}" y="${D.oben - 12}">${texte.d ?? 'Druck <tspan class="marke">Soll, nicht gemessen</tspan>'}</text>
    <text class="titel t-ziel" x="${l}" y="${G.sy(ziel) - 11}">Ziel ${ziel} g</text>`;
  const q = (s) => svg.querySelector(s);
  const gl = q('.g-linie'), gf = q('.g-flaeche'), fl = q('.f-linie'), ff = q('.f-flaeche'), jetzt = q('.jetzt'), gp = q('.g-punkt'), fp = q('.f-punkt');
  let letzte = -1;
  return (werte, m) => {
    const x = sx(m.t);
    jetzt.setAttribute('d', `M${x} ${G.oben}V${D.unten}`);
    gp.setAttribute('transform', `translate(${x} ${G.sy(m.g)})`);
    fp.setAttribute('transform', `translate(${x} ${F.sy(m.fluss)})`);
    const n = Math.min(werte.length, Math.floor(m.t * 10) + 1);
    if (n === letzte) return;
    letzte = n;
    const teil = werte.slice(0, n), ende = `L${x.toFixed(1)} `;
    const linie = (b, k) => 'M' + teil.map((p) => `${sx(p.t).toFixed(1)} ${b.sy(p[k]).toFixed(1)}`).join('L') + ende + b.sy(m[k]).toFixed(1);
    const a = linie(G, 'g'), c = linie(F, 'fluss');
    gl.setAttribute('d', a); gf.setAttribute('d', `${a}V${G.unten}H${sx(0)}Z`);
    fl.setAttribute('d', c); ff.setAttribute('d', `${c}V${F.unten}H${sx(0)}Z`);
  };
}
