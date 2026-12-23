// PROTOTYP. Alle Übergänge. Regel für jeden davon: Das DOM steht sofort im Endzustand, die Bewegung liegt nur als Auflage darüber.
// Deshalb trifft ein Tipp immer schon das Ziel, und ein Abbruch hinterlässt nie etwas Halbes. Bewegt werden nur transform und opacity.
const ruhig = () => document.documentElement.hasAttribute('data-ruhig');
const rem = () => parseFloat(document.documentElement.style.fontSize) || 10;
const sacht = (p) => 1 - (1 - p) ** 3, weich = (p) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2);
const spiele = (el, bilder, ms, mehr = {}) => el?.animate(bilder, { duration: ms, easing: 'ease-out', ...mehr });

// Eine Bühne: Solange ein großer Moment läuft, halten alle Figuren außerhalb von [data-solo] still.
let grossT = 0;
function gross(ms) { document.documentElement.setAttribute('data-gross', ''); UHR.weg(grossT); grossT = UHR.nach(ms, () => document.documentElement.removeAttribute('data-gross')); }

// Merkt sich vor dem Neuzeichnen, wo jede Figur gerade wirklich steht, auch mitten im Flug.
function merke(wurzel) {
  const m = new Map();
  for (const el of wurzel.querySelectorAll('[data-gleit]')) { const r = el.getBoundingClientRect(), b = el.querySelector('.bewegt'); m.set(el.dataset.gleit, { el, x: r.left + r.width / 2, y: r.bottom, h: r.height, r, st: stimmungVon(el), figur: el.dataset.figur, lage: b ? getComputedStyle(b).transform : 'none' }); }
  return m;
}
const stimmungVon = (el) => /\bs-(\w+)/.exec(el.getAttribute('class') ?? '')?.[1];
// Wurfbogen als Stützpunkte: von (dx, dy) nach 0, dazwischen hoch, auf Wunsch mit Drehung
const bogen = (dx, dy, s, hoch, dreh = 0, takt = weich, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const p = takt(i / n), q = i / n; return { transform: `translate(${(dx * (1 - p)).toFixed(1)}px,${(dy * (1 - p) - hoch * 4 * q * (1 - q)).toFixed(1)}px) rotate(${(dreh * (1 - q)).toFixed(1)}deg) scale(${(s + (1 - s) * p).toFixed(3)})` }; });

// Nach dem Neuzeichnen: gleiche Figur an neuem Platz gleitet, neue Stimmung wechselt, wer fehlt, taucht ab, wer neu ist, taucht auf.
function bewege(buehne, vor, { auftauchen = false, abtauchen = false, krone = 'wurf', dauer = 460 } = {}) {
  const da = new Set();
  let neu = 0;
  for (const el of buehne.querySelectorAll('[data-gleit]')) {
    const k = el.dataset.gleit, a = vor.get(k); da.add(k);
    if (ruhig()) { if (k === 'krone' && a && a.el !== el) spiele(el, [{ opacity: 0 }, { opacity: 1 }], 220); continue; }
    if (!a) { if (auftauchen) tauche(el, true, 70 * neu++); continue; }
    for (const x of el.getAnimations()) if (x.id === 'gleit') x.cancel();
    const r = el.getBoundingClientRect(), dx = a.x - r.left - r.width / 2, dy = a.y - r.bottom, s = a.h / r.height, weit = Math.hypot(dx, dy);
    const flug = k === 'krone' && a.el !== el;
    if (flug && weit > 20) krone === 'kopf' ? ueberKopf(buehne, el, dx, dy) : wurf(buehne, el, dx, dy);
    else if (weit > 2 || Math.abs(s - 1) > 0.02) spiele(el, bogen(dx, dy, s, Math.min(6 * rem(), weit * 0.16)), dauer, { easing: 'linear', id: 'gleit' });
    const st = stimmungVon(el);
    if (a.st && st && a.st !== st) wandel(el, a.st, st, a.lage, a.figur);
    else if (weit > 40 && !flug) spiele(el.querySelector('.wandel'), [{ transform: 'none', offset: 0 }, { transform: 'none', offset: 0.68 }, { transform: 'scale(1.09,.88)', offset: 0.78 }, { transform: 'scale(.97,1.04)', offset: 0.9 }, { transform: 'none' }], dauer * 1.45);
  }
  if (!abtauchen || ruhig()) return;
  const b = buehne.getBoundingClientRect(), schicht = document.createElement('div'); schicht.className = 'abgang'; schicht.setAttribute('aria-hidden', 'true');
  for (const [k, a] of vor) if (!da.has(k) && k.startsWith('figur')) { Object.assign(a.el.style, { position: 'absolute', left: `${a.r.left - b.left}px`, top: `${a.r.top - b.top + buehne.scrollTop}px`, width: `${a.r.width}px`, height: `${a.r.height}px` }); delete a.el.dataset.gleit; schicht.append(a.el); spiele(a.el, [{ transform: 'none' }, { transform: 'translateY(-1.6rem)', offset: 0.22 }, { transform: 'translateY(32rem)' }], 380, { easing: 'ease-in', fill: 'forwards' }); }
  if (schicht.children.length) { buehne.append(schicht); UHR.nach(400, () => schicht.remove()); }
}
// Hinter der Theke hoch. Die Kante liegt genau an den Füßen, deshalb reicht ein Zuschnitt.
function tauche(el, rein, warte = 0) {
  spiele(el, [{ transform: 'translateY(101%)', clipPath: 'inset(-10% -10% 101% -10%)' }, { transform: 'translateY(-7%)', clipPath: 'inset(-10% -10% -7% -10%)', offset: 0.7 }, { transform: 'none', clipPath: 'inset(-10% -10% -10% -10%)' }], 420, { delay: warte, fill: 'backwards', easing: 'cubic-bezier(.3,.8,.4,1)' });
}

// Stimmungswechsel: Das neue Gesicht ist sofort da, nur noch mit geschlossenen Augen. Der Körper federt aus seiner alten Lage hinein.
function wandel(el, von, nach, lage = 'none', figur = el.dataset.figur) {
  if (ruhig()) return;
  if (nach === 'schlaeft' && figur) return einschlafen(el, von, figur, lage);
  const g = el.querySelector('.wandel'), wach = von === 'schlaeft', ms = wach ? 640 : 420;
  spiele(g, [{ transform: lage }, { transform: wach ? 'scale(1.06,.9)' : 'scale(1.12,.83)', offset: 0.26 }, { transform: wach ? 'scale(.93,1.1)' : 'scale(.94,1.08)', offset: 0.6 }, { transform: 'scale(1.02,.98)', offset: 0.82 }, { transform: 'none' }], ms);
  for (const l of el.querySelectorAll('.lid')) spiele(l, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(1)', offset: 0.3 }, { transform: 'scaleY(0)' }], ms * 0.85);
  for (const a of el.querySelectorAll('.arm')) spiele(a, [{ transform: 'scale(.6,0)' }, { transform: 'scale(.6,0)', offset: 0.2 }, { transform: 'scale(1,1.15)', offset: 0.65 }, { transform: 'none' }], ms);
  for (const a of el.querySelectorAll('.perle')) spiele(a, [{ transform: 'translateY(-14px) scale(0)' }, { transform: 'none' }], 300, { delay: 160, fill: 'backwards' });
}
// Einschlafen darf dauern, dabei wartet niemand auf eine Antwort: Die alten Augen fallen in zwei Anläufen zu.
function einschlafen(el, von, figur, lage) {
  const neu = el.querySelector('.gesicht'), alt = document.createElementNS('http://www.w3.org/2000/svg', 'g'), mitLid = ['wartet', 'laeuft', 'fragt', 'pech'].includes(von) ? von : 'wartet';
  alt.innerHTML = gesicht(KOERPER[figur].g, mitLid, KOERPER[figur].h).replace(/<\/?g[^>]*>/g, ''); neu.before(alt); neu.style.visibility = 'hidden';
  const fertig = () => { alt.remove(); neu.style.visibility = ''; };
  spiele(el.querySelector('.wandel'), [{ transform: lage }, { transform: 'none', offset: 0.15 }, { transform: 'scale(1.03,.95)', offset: 0.45 }, { transform: 'scale(.99,1.02)', offset: 0.6 }, { transform: 'scale(1.05,.92)', offset: 0.9 }, { transform: 'none' }], 1700);
  for (const l of alt.querySelectorAll('.lid')) { const a = spiele(l, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(.7)', offset: 0.4 }, { transform: 'scaleY(.25)', offset: 0.58 }, { transform: 'scaleY(1)', offset: 0.92 }, { transform: 'scaleY(1)' }], 1300, { easing: 'ease-in-out' }); a.onfinish = a.oncancel = fertig; }
}

// Die Krone. A: Der Alte wirft, der Neue fängt. B: Sie springt über den Kopf der eigenen Figur.
const fange = (el, warte) => { spiele(el.parentElement.querySelector('.gefaess'), [{ transform: 'none' }, { transform: 'scale(1.1,.84)', offset: 0.3 }, { transform: 'scale(.95,1.07)', offset: 0.62 }, { transform: 'none' }], 380, { delay: warte }); };
function wurf(buehne, el, dx, dy) {
  gross(1100); const hoch = Math.min(15 * rem(), Math.abs(dx) * 0.3);
  spiele(el, bogen(dx, dy, 1, hoch, dx > 0 ? 380 : -380, (p) => p, 24), 680, { easing: 'linear', id: 'gleit' }).onfinish = () => bohnenplatzer(buehne, el);
  fange(el, 660);
}
function ueberKopf(buehne, el, dx, dy) {
  const kopf = buehne.querySelector('.richter .fig'), k = kopf?.getBoundingClientRect(), z = el.getBoundingClientRect();
  if (!k?.width) return wurf(buehne, el, dx, dy); // am Handy steht niemand dazwischen
  gross(1200); const R = rem(), mx = k.left + k.width / 2 - z.left - z.width / 2, my = k.top + k.height * 0.08 - z.bottom, sinn = dx > 0 ? 1 : -1, P = [], n = 14;
  for (let i = 0; i <= n; i++) { const q = i / n; P.push({ transform: `translate(${dx + (mx - dx) * q}px,${dy + (my - dy) * q - 34 * q * (1 - q) * R}px) rotate(${sinn * (200 - 200 * q)}deg)`, offset: q * 0.46 }); }
  P.push({ transform: `translate(${mx}px,${my + 1.4 * R}px) scale(1.14,.72)`, offset: 0.52 });
  for (let i = 1; i <= n; i++) { const q = i / n; P.push({ transform: `translate(${mx * (1 - q)}px,${my * (1 - q) - 44 * q * (1 - q) * R}px) rotate(${-sinn * 360 * q}deg)`, offset: 0.54 + q * 0.46 }); }
  spiele(el, P, 880, { easing: 'linear', id: 'gleit' }).onfinish = () => bohnenplatzer(buehne, el);
  spiele(kopf, [{ transform: 'none' }, { transform: 'none', offset: 0.38 }, { transform: 'scale(1.16,.76)', offset: 0.58 }, { transform: 'scale(.93,1.12)', offset: 0.8 }, { transform: 'none' }], 760);
  fange(el, 860);
}
function bohnenplatzer(buehne, el, anzahl = 9) {
  if (!el.isConnected) return;
  const b = buehne.getBoundingClientRect(), r = el.getBoundingClientRect(), s = document.createElement('div'), R = rem(); s.className = 'platzer'; s.setAttribute('aria-hidden', 'true');
  s.style.transform = `translate(${r.left - b.left + r.width / 2}px,${r.top - b.top + buehne.scrollTop + r.height * 0.6}px)`; s.innerHTML = '<i></i>'.repeat(anzahl); buehne.append(s);
  [...s.children].forEach((e, i) => { const w = -Math.PI * (0.06 + 0.88 * (i / (anzahl - 1))), l = (11 + (i * 5) % 7) * R; e.style.background = ['#ffd53d', '#a34a24', '#fff6ea'][i % 3]; spiele(e, [{ transform: 'scale(.3)', opacity: 1 }, { transform: `translate(${Math.cos(w) * l}px,${Math.sin(w) * l}px) rotate(${i * 80}deg)`, opacity: 1, offset: 0.55 }, { transform: `translate(${Math.cos(w) * l * 1.25}px,${Math.sin(w) * l + 9 * R}px) rotate(${i * 140}deg) scale(.6)`, opacity: 0 }], 620, { fill: 'forwards' }); });
  UHR.nach(640, () => s.remove());
}

// Die Bohnenkarte kommt an. Sie liegt sofort fertig da, die Ankunft ist nur Auflage. Ein Tipp darauf bricht ab und dreht sie gleich um.
let ankunft = null;
function kommAn(buehne, art) {
  ankunft?.(); const karte = buehne.querySelector('.ankunft .karte'), dreh = karte?.querySelector('.dreh'), sticker = buehne.querySelector('.landsticker'), zeile = buehne.querySelector('.neuland'); if (!karte) return;
  if (ruhig()) { spiele(karte, [{ opacity: 0 }, { opacity: 1 }], 250); return; }
  const R = rem(), alle = [], tu = (...a) => { const x = spiele(...a); if (x) alle.push(x); return x; };
  const huelle = document.createElement('div'); huelle.className = 'huelle'; huelle.innerHTML = bohnzo('zu'); dreh.append(huelle); karte.classList.add('kommt'); const platz = karte.parentElement; platz.dataset.tun = karte.querySelector('.vorn').dataset.tun; // der ganze Platz ist antippbar, egal wo die Karte gerade fliegt
  const requisit = document.createElement('div'); requisit.className = `requisit r-${art}`; requisit.setAttribute('aria-hidden', 'true');
  let ms = 1450;
  if (art === 'wurf') { // Aus dem Handgelenk auf den Tisch geworfen, rutscht aus, dann dreht sie sich um
    tu(karte, [{ transform: `translate(${78 * R}px,${-46 * R}px) rotate(250deg) scale(1.5)`, easing: 'cubic-bezier(.2,.7,.3,1)' }, { transform: `translate(${-1.6 * R}px,0) rotate(-9deg) scale(1)`, offset: 0.46, easing: 'ease-out' }, { transform: 'rotate(-6deg)', offset: 0.6 }, { transform: 'translateY(-2.4rem) rotate(-2deg) scale(1.07)', offset: 0.8 }, { transform: 'none' }], ms, { easing: 'linear' });
    tu(dreh, [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(180deg)', offset: 0.6, easing: 'cubic-bezier(.5,0,.3,1.15)' }, { transform: 'rotateY(0)', offset: 0.97 }, { transform: 'rotateY(0)' }], ms, { easing: 'linear' });
  } else if (art === 'tuete') { // Springt aus der Kaffeetüte und wendet in der Luft
    ms = 1600; requisit.innerHTML = '<svg viewBox="0 0 320 300"><path d="M28 34L48 10 68 34 88 10 108 34 128 10 148 34 168 10 188 34 208 10 228 34 248 10 268 34 290 12L300 280A20 20 0 0 1 280 300H40A20 20 0 0 1 20 280Z" fill="#a65a30"/><path d="M268 34L290 12 300 280A20 20 0 0 1 280 300H222C258 230 270 130 268 34Z" fill="#0002"/><ellipse cx="156" cy="170" rx="44" ry="60" transform="rotate(24 156 170)" fill="#ffe2b8"/><path d="M136 118C168 142 134 190 176 222" fill="none" stroke="#a65a30" stroke-width="11" stroke-linecap="round"/></svg>'; karte.after(requisit);
    tu(requisit.firstChild, [{ transform: `translateY(${44 * R}px)` }, { transform: 'none', offset: 0.17 }, { transform: 'rotate(-4deg) scale(1.04,.95)', offset: 0.23 }, { transform: 'rotate(4deg) scale(1.08,.88)', offset: 0.31 }, { transform: 'scale(.94,1.1)', offset: 0.38 }, { transform: 'none', offset: 0.46 }, { transform: `translateY(${56 * R}px)`, offset: 0.74 }, { transform: `translateY(${56 * R}px)` }], ms, { fill: 'forwards' });
    tu(karte, [{ transform: `translateY(${70 * R}px) scale(.42)` }, { transform: `translateY(${17 * R}px) scale(.42)`, offset: 0.17 }, { transform: `translateY(${17 * R}px) scale(.42)`, offset: 0.34, easing: 'cubic-bezier(.2,.8,.4,1)' }, { transform: `translateY(${-7 * R}px) scale(.72) rotate(8deg)`, offset: 0.6, easing: 'cubic-bezier(.6,0,.9,.6)' }, { transform: 'scale(1.02,.98) rotate(0)', offset: 0.84 }, { transform: 'none' }], ms, { easing: 'linear' });
    tu(dreh, [{ transform: 'rotateY(540deg)' }, { transform: 'rotateY(540deg)', offset: 0.36, easing: 'cubic-bezier(.3,.3,.4,1)' }, { transform: 'rotateY(0)', offset: 0.86 }, { transform: 'rotateY(0)' }], ms, { easing: 'linear' });
  } else { // Bohnzo hat beim Laden darauf gekaut und gibt sie heraus
    ms = 1700; requisit.innerHTML = bohnzo('spuckt'); karte.before(requisit);
    tu(requisit.firstChild, [{ transform: 'scale(.2)', opacity: 0 }, { transform: 'none', opacity: 1, offset: 0.12 }, { transform: 'none', opacity: 1, offset: 0.7 }, { transform: `translateY(${70 * R}px)`, opacity: 1, offset: 0.95 }, { transform: `translateY(${70 * R}px)`, opacity: 1 }], ms, { fill: 'forwards' });
    tu(karte, [{ transform: 'translateY(4rem) scale(.04)', opacity: 0 }, { transform: 'translateY(4rem) scale(.04)', opacity: 0, offset: 0.43 }, { transform: 'translateY(4rem) scale(.05)', opacity: 1, offset: 0.44, easing: 'cubic-bezier(.2,.9,.4,1)' }, { transform: `translateY(${-3 * R}px) rotate(-7deg) scale(1.1)`, opacity: 1, offset: 0.74, easing: 'ease-in-out' }, { transform: 'none', opacity: 1, offset: 0.9 }, { transform: 'none', opacity: 1 }], ms, { easing: 'linear' });
    tu(dreh, [{ transform: 'rotateY(180deg)' }, { transform: 'rotateY(180deg)', offset: 0.62, easing: 'cubic-bezier(.4,0,.3,1.1)' }, { transform: 'rotateY(0)', offset: 0.92 }, { transform: 'rotateY(0)' }], ms, { easing: 'linear' });
  }
  const weg = () => { huelle.remove(); requisit.remove(); karte.classList.remove('kommt'); delete platz.dataset.tun; };
  if (sticker) { // Der Länder-Sticker klatscht erst auf, wenn die Karte liegt
    tu(sticker, [{ transform: 'translate(4rem,-9rem) rotate(38deg) scale(2.5)', opacity: 0 }, { transform: 'translate(3rem,-7rem) rotate(30deg) scale(2.2)', opacity: 1, offset: 0.25 }, { transform: 'rotate(-3deg) scale(.92)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], 460, { delay: ms + 120, fill: 'backwards', easing: 'ease-in' });
    tu(zeile, [{ transform: 'scale(.6)', opacity: 0 }, { transform: 'scale(1.06)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], 320, { delay: ms + 440, fill: 'backwards' });
    tu(karte, [{ transform: 'none' }, { transform: 'rotate(-1.6deg) scale(.975)', offset: 0.35 }, { transform: 'none' }], 260, { delay: ms + 430 });
  }
  gross(ms + 800);
  const n = UHR.nach(ms, weg);
  ankunft = () => { UHR.weg(n); weg(); for (const a of alle) a.cancel(); ankunft = null; };
  UHR.nach(ms + 900, () => { ankunft = null; });
}
