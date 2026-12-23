// PROTOTYP. Drei Logos für Bohnzo (#23). Jedes liefert wort, icon und favicon für hell und dunkel als fertiges SVG.
import { TITAN, BAGEL } from './buchstaben.mjs';

const MILCH = '#fff6ea', TIEF = '#1c1340', BLAU = '#1c2796', ROSA = '#ffb1cc', NACHT = '#1a1f73', HELLROSA = '#ffc4d9';
const r1 = (v) => Math.round(v * 10) / 10;
const svg = (b, h, inhalt, titel = 'Bohnzo') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${b} ${h}" role="img" aria-label="${titel}">${inhalt}</svg>`;
const linie = (d, f, b) => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${b}" stroke-linecap="round" stroke-linejoin="round"/>`;

/* ---------- A: Das Maul. Die Kerbe der Bohne ist ein Grinsen, die sechs Buchstaben sind die Zähne. ---------- */
const HIMBEER = '#ee2f6b', HIMBEER_TIEF = '#c0144f';
const maulMitte = (t) => 214 + 52 * (1 - (2 * t - 1) ** 2) - 30 + 15 * Math.sin(2 * Math.PI * t) - 20 * t;
const maulDicke = (t, max) => max * Math.max(0, 1 - Math.abs(2 * t - 1) ** 2.6) ** 0.55;
const X0 = 48, X1 = 552;
const maul = (t, v, max) => [X0 + t * (X1 - X0), maulMitte(t) + (v * 2 - 1) * maulDicke(t, max)];
function maulForm(max) {
  const o = [], u = [];
  for (let i = 0; i <= 60; i++) { o.push(maul(i / 60, 0, max).map(r1).join(' ')); u.unshift(maul(i / 60, 1, max).map(r1).join(' ')); }
  return `M${o.join('L')}L${u.join('L')}Z`;
}
// Biegt einen Umriss in das Maul: jede Strecke wird geteilt, dann wandert jeder Punkt.
function biegen(d, f) {
  let x = 0, y = 0, sx = 0, sy = 0, aus = ''; const p = ([a, b]) => `${r1(a)} ${r1(b)}`, N = 6;
  const quad = (x1, y1, x2, y2) => {
    const an = (t) => [(1 - t) ** 2 * x + 2 * (1 - t) * t * x1 + t * t * x2, (1 - t) ** 2 * y + 2 * (1 - t) * t * y1 + t * t * y2];
    for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, m = an((a + b) / 2), s = an(a), e = an(b); aus += `Q${p(f(2 * m[0] - (s[0] + e[0]) / 2, 2 * m[1] - (s[1] + e[1]) / 2))} ${p(f(...e))}`; }
    x = x2; y = y2;
  };
  for (const [, c, rest] of d.matchAll(/([MLHVQZ])([^MLHVQZ]*)/g)) {
    const z = (rest.match(/-?[\d.]+/g) ?? []).map(Number);
    if (c === 'M') { [x, y] = z; sx = x; sy = y; aus += `M${p(f(x, y))}`; }
    else if (c === 'Z') { quad((x + sx) / 2, (y + sy) / 2, sx, sy); aus += 'Z'; }
    else if (c === 'Q') for (let i = 0; i < z.length; i += 4) quad(z[i], z[i + 1], z[i + 2], z[i + 3]);
    else for (let i = 0; i < z.length; i += c === 'L' ? 2 : 1) { const [a, b] = c === 'L' ? [z[i], z[i + 1]] : c === 'H' ? [z[i], y] : [x, z[i]]; quad((x + a) / 2, (y + b) / 2, a, b); }
  }
  return aus;
}
function zahnBuchstaben(max) {
  const von = 0.035, bis = 0.965, luecke = 0.011, wort = [...'BOHNZO'], breite = wort.map((c) => TITAN[c].box[2] - TITAN[c].box[0]);
  breite[0] *= 1.12; breite[5] *= 1.12;
  const k = (bis - von - luecke * 5) / breite.reduce((a, b) => a + b); let t = von;
  return wort.map((c, i) => {
    const [x0, y0, x1, y1] = TITAN[c].box, t0 = t, w = breite[i] * k; t += w + luecke;
    return `<path d="${biegen(TITAN[c].d, (x, y) => maul(t0 + (x - x0) / (x1 - x0) * w, (y - y0) / (y1 - y0), max))}" fill="${MILCH}"/>`;
  }).join('');
}
function zahnreihe(n, max, von = 0.05, bis = 0.95, luecke = 0.014) {
  const w = (bis - von - luecke * (n - 1)) / n;
  return Array.from({ length: n }, (_, i) => {
    const a = von + i * (w + luecke), P = [];
    for (let j = 0; j <= 8; j++) P.push(maul(a + w * j / 8, 0, max)); for (let j = 8; j >= 0; j--) P.push(maul(a + w * j / 8, 1, max));
    return `<path d="M${P.map((q) => q.map(r1).join(' ')).join('L')}Z" fill="${MILCH}" stroke="${MILCH}" stroke-width="5" stroke-linejoin="round"/>`;
  }).join('');
}
const maulKoerper = `<path d="M12 214C6 112 128 62 296 62C466 62 596 104 590 204C584 312 452 366 292 366C132 366 18 316 12 214Z" fill="${HIMBEER}"/><path d="M590 204C584 312 452 366 292 366C230 366 172 358 126 342C330 352 520 300 566 142C582 160 591 181 590 204Z" fill="${HIMBEER_TIEF}"/>`;
const maulKopf = (zaehne, dicke, auge = 1) => `${maulKoerper}<circle cx="212" cy="66" r="${45 * auge + 13}" fill="${HIMBEER}"/><circle cx="352" cy="54" r="${58 * auge + 13}" fill="${HIMBEER}"/><circle cx="212" cy="66" r="${45 * auge}" fill="#fff"/><circle cx="228" cy="76" r="${19 * auge}" fill="${TIEF}"/><circle cx="352" cy="54" r="${58 * auge}" fill="#fff"/><circle cx="332" cy="68" r="${22 * auge}" fill="${TIEF}"/><path d="${maulForm(dicke + 11)}" fill="${TIEF}" stroke="${TIEF}" stroke-width="6" stroke-linejoin="round"/>${zaehne}`;
const MAUL = {
  name: 'Das Maul', idee: 'Die Kerbe der Bohne ist sein Grinsen. Die sechs Buchstaben sind die Zähne.',
  wort: () => svg(604, 392, `<g transform="translate(0 22)">${maulKopf(zahnBuchstaben(72), 72)}</g>`),
  icon: (dunkel) => svg(512, 512, `<rect width="512" height="512" fill="${dunkel ? NACHT : '#ffd53d'}"/><g transform="translate(0 92) rotate(-7 256 170) scale(.85)">${maulKopf(zahnreihe(5, 78, .06, .94, .03), 78, 1.15)}</g>`),
  favicon: () => svg(16, 16, `<ellipse cx="8" cy="9.8" rx="8" ry="6.2" fill="${HIMBEER}"/><circle cx="5" cy="4" r="3" fill="${HIMBEER}"/><circle cx="10.5" cy="3.6" r="3.6" fill="${HIMBEER}"/><circle cx="5" cy="4" r="2.1" fill="#fff"/><circle cx="10.5" cy="3.6" r="2.7" fill="#fff"/><rect x="5" y="3.5" width="1.5" height="1.5" fill="${TIEF}"/><rect x="9" y="3.5" width="1.5" height="1.5" fill="${TIEF}"/><path d="M1.4 8H14.6C14.6 12 12 14 8 14S1.4 12 1.4 8Z" fill="${TIEF}"/><path d="M2.5 9H5V12.2C3.500 11.600 2.600 10.500 2.500 9ZM6 9H10V12.900H6ZM11 9H13.500C13.400 10.500 12.500 11.600 11 12.200Z" fill="${MILCH}"/>`),
};

/* ---------- B: Der Zottel. Fell statt glatter Haut, müde Lider, eine Kaffeebohne als Nase. ---------- */
const FELL = '#ff5f3c', FELL_TIEF = '#d93a17', FELL_HELL = '#ff8a5e';
// Zotteln rund um eine Ellipse, alle nach unten gekämmt.
function fell(cx, cy, rx, ry, n, lang, unruhe = 0.35) {
  const zufall = (i) => { const s = Math.sin(i * 91.7 + 3.1) * 4375.5; return s - Math.floor(s); }, P = [];
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (i / n) * 2 * Math.PI, b = a + 2 * Math.PI / n, m = (a + b) / 2, l = lang * (1 - unruhe + 2 * unruhe * zufall(i));
    const kamm = Math.cos(m) * 0.16, w = m + kamm, tal = [cx + rx * Math.cos(b), cy + ry * Math.sin(b)];
    const spitze = [cx + (rx + l) * Math.cos(w), cy + (ry + l) * Math.sin(w) + l * 0.25], q = (t, k) => [cx + (rx + l * k) * Math.cos(t), cy + (ry + l * k) * Math.sin(t)];
    if (!i) P.push(`M${r1(cx + rx * Math.cos(a))} ${r1(cy + ry * Math.sin(a))}`);
    P.push(`Q${q(a + (m - a) * .5, .72).map(r1).join(' ')} ${spitze.map(r1).join(' ')}Q${q(b - (b - m) * .35, .35).map(r1).join(' ')} ${tal.map(r1).join(' ')}`);
  }
  return P.join('') + 'Z';
}
const straehnen = (P, b = 9) => linie(P.map(([x, y, l = 22, s = 6]) => `M${x} ${y}q${s} ${l * .5} ${-s * .4} ${l}`).join(''), FELL_TIEF, b);
const lidAuge = (x, y, r, dx, dy, p, zu, kipp) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x + dx}" cy="${y + dy}" r="${p}" fill="${TIEF}"/><g transform="rotate(${kipp} ${x} ${y})"><path d="M${x - r - 3} ${y - r * zu}A${r + 3} ${r + 3} 0 0 1 ${x + r + 3} ${y - r * zu}Z" transform="translate(0 0)" fill="${FELL_TIEF}"/></g>`;
const bohnennase = (x, y, k = 1) => `<g transform="translate(${x} ${y}) rotate(-14) scale(${k})"><ellipse rx="44" ry="31" fill="#6d2f1c"/><path d="M-37 3C-18 -14 -8 14 10 1S30 -10 38 -5" fill="none" stroke="#3a150b" stroke-width="8" stroke-linecap="round"/><path d="M-22 -16Q-12 -22 0 -22" fill="none" stroke="#b56a45" stroke-width="6" stroke-linecap="round"/></g>`;
const zottelGesicht = `${lidAuge(-44, -34, 47, 12, 14, 15, .02, -12)}${lidAuge(46, -40, 56, -14, 18, 17, .1, 13)}${bohnennase(4, 34, 1.12)}${linie('M-34 86Q4 112 52 80', TIEF, 11)}`;
const zottelKopf = `<path d="${fell(0, 0, 118, 118, 26, 40)}" fill="${FELL}"/>${straehnen([[-98, -10], [-84, 40, 26], [98, 0, 24, -6], [88, 52, 24, -6], [-58, 78], [84, -52, 20, -6], [-88, -58, 20]])}<path d="M-20 -128Q-46 -176 -14 -196Q-16 -168 4 -150Q4 -186 38 -198Q22 -166 32 -122Z" fill="${FELL}"/>`;
const tatze = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-36 -22Q-40 26 -26 34Q-16 40 -12 26Q-8 42 2 42Q12 42 14 26Q20 38 28 32Q42 20 34 -22Q20 -40 0 -40T-36 -22Z" fill="${FELL}"/>${linie('M-12 8V26M13 8V26', FELL_TIEF, 6)}</g>`;
function hopsWort(f) {
  let x = 0; const dreh = [-5, 4, -3, 5, -6, 7], hoch = [0, 8, -4, 6, -2, 8];
  return [...'Bohnzo'].map((c, i) => { const g = BAGEL[c], [x0, , x1] = g.box, m = (x0 + x1) / 2; const t = `<path transform="translate(${r1(x - x0)} ${hoch[i]}) rotate(${dreh[i]} ${r1(m)} -260)" d="${g.d}" fill="${f}"/>`; x += x1 - x0 + 34; return t; }).join('');
}
const ZOTTEL = {
  name: 'Der Zottel', idee: 'Fell statt glatter Haut, müde Lider vor dem ersten Kaffee, eine Kaffeebohne als Nase.',
  wort: (dunkel) => svg(624, 392, `<clipPath id="kante"><rect width="624" height="292"/></clipPath><g clip-path="url(#kante)"><g transform="translate(446 176) scale(.84)">${zottelKopf}${zottelGesicht}</g></g><g transform="translate(16 372) scale(.169)">${hopsWort(dunkel ? HELLROSA : BLAU)}</g>${tatze(340, 276, .72)}${tatze(558, 278, .72)}`),
  icon: (dunkel) => svg(512, 512, `<rect width="512" height="512" fill="${dunkel ? NACHT : ROSA}"/><g transform="translate(252 330) scale(1.72)"><path d="${fell(0, 0, 128, 128, 26, 40)}" fill="${FELL}"/><path d="M-20 -128Q-46 -176 -14 -186Q-16 -168 4 -150Q4 -176 38 -188Q22 -166 32 -122Z" fill="${FELL}"/>${straehnen([[-112, -20], [-102, 40, 26], [116, -10, 24, -6], [104, 46, 24, -6]])}${zottelGesicht}</g>`),
  favicon: () => svg(16, 16, `<path d="M6 2L6.500 0L8 1.500L10 0L10 1.800L13 1.300L13 3.500L15.500 4L14.600 6.500L16 9L14.800 10.500L15.500 13L13 13.200L12.500 15.700L10 14.700L8 16L6 14.700L3.500 15.700L3 13.200L.5 13L1.200 10.500L0 9L1.400 6.500L.5 4L3 3.500L3 1.300Z" fill="${FELL}"/><circle cx="5" cy="6.500" r="2.900" fill="#fff"/><circle cx="11" cy="6.300" r="3.200" fill="#fff"/><path d="M1.900 5.500A3.200 3.200 0 0 1 8 5.500ZM7.800 5A3.400 3.400 0 0 1 14.300 5Z" fill="${FELL_TIEF}"/><rect x="5" y="6" width="2" height="2" fill="${TIEF}"/><rect x="9" y="6" width="2" height="2" fill="${TIEF}"/><ellipse cx="8" cy="10.700" rx="2.900" ry="1.900" fill="#5a2110"/>`),
};

/* ---------- C: Im Namen. Kein Körper: Die beiden o sind die Augen, die Kerbe darunter ist der Mund. ---------- */
const ring = (x, y, r, b, f, dx, dy, p) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${MILCH}" stroke="${f}" stroke-width="${b}"/><circle cx="${x + dx}" cy="${y + dy}" r="${p}" fill="${TIEF}"/>`;
const NAME = {
  name: 'Im Namen versteckt', idee: 'Kein Körper. Die beiden o sind Augen, die Kerbe der Bohne ist der Mund.',
  wort: (dunkel) => { const f = dunkel ? HELLROSA : BLAU, b = 35;
    return svg(780, 400, `${linie('M32 80V230H78A39 39 0 0 0 78 152H32M72 152A36 36 0 0 0 72 80H32', f, b)}${ring(209, 182, 50, b, f, 12, 10, 19)}${linie('M303 230V70M303 188A36 36 0 0 1 375 188V230M419 230V146M419 188A36 36 0 0 1 491 188V230M532 150H594L532 230H596', f, b)}${ring(694, 176, 58, b, f, -16, 12, 22)}${linie('M190 292C262 384 396 380 470 346S640 344 716 280', f, 30)}`);
  },
  icon: (dunkel) => { const f = dunkel ? HELLROSA : BLAU;
    return svg(512, 512, `<rect width="512" height="512" fill="${dunkel ? NACHT : '#7ed3f2'}"/>${ring(152, 204, 74, 50, f, 20, 14, 29)}${ring(344, 184, 92, 50, f, -26, 18, 36)}${linie('M104 344C152 428 232 424 274 394S380 392 420 334', f, 46)}`);
  },
  favicon: (dunkel) => { const f = dunkel ? HELLROSA : BLAU;
    return svg(16, 16, `<circle cx="4" cy="5" r="4" fill="${f}"/><circle cx="11.500" cy="4.500" r="4.500" fill="${f}"/><rect x="2" y="3" width="4" height="4" rx="1" fill="${MILCH}"/><rect x="9" y="2" width="5" height="5" rx="1" fill="${MILCH}"/><rect x="4" y="4" width="2" height="2" fill="${TIEF}"/><rect x="10" y="4" width="2" height="2" fill="${TIEF}"/><path d="M2 11.500C4 15.500 7 14.500 8.500 13.500S12.500 13.500 14 11" fill="none" stroke="${f}" stroke-width="2.200" stroke-linecap="round"/>`);
  },
};
export const LOGOS = { maul: MAUL, zottel: ZOTTEL, name: NAME };
