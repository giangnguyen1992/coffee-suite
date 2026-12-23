// PROTOTYP. Figuren, Gefäße, Tüten und die Spielereien: Bisse, Kaffeeringe, Zuckerguss, Tropfen.
// gleit: Name, unter dem bewegung.js die Figur nach dem Neuzeichnen wiederfindet
const fig = (k, st = 'wartet', extra = '', gleit = '') => { const b = KOERPER[k]; return `<svg class="fig s-${st}" ${gleit ? `data-gleit="${gleit}" data-figur="${k}"` : ''} viewBox="0 0 220 236" aria-hidden="true"><g class="wandel"><g class="bewegt">${st === 'sieg' ? armeSieg(b.arme) : ''}${b.svg(b.h, schatten(b.h))}<g class="gesicht">${gesicht(b.g, st, b.h)}</g>${extra}</g></g></svg>`; };
const strich = (d, b = 9, f = 'var(--glieder)') => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${b}" stroke-linecap="round" stroke-linejoin="round"/>`;
const krone = '<svg class="krone" viewBox="-54 -44 108 66" aria-hidden="true"><path d="M-42 16L-48 -28L-22 -8L0 -36L22 -8L48 -28L42 16Z" fill="#ffd53d" stroke="#1c1340" stroke-width="6" stroke-linejoin="round"/></svg>';

// Gefäße: Die Schichten zeigen, wie viel Kaffee und Milch drin ist. Mit Stimmung bekommen sie ein Gesicht.
const K = '#6d2f1c', KM = '#b9774f', MI = '#fff6ea';
function gefaess(g, st, gleit = '') {
  const ges = (m) => (st ? gesicht(m, st, '#fff') : ''), beine = st ? BEINE(86, 134, 178).replaceAll('V228', 'V214') : '';
  const T = {
    flat: ['0 20 230 200', `${beine}${strich('M176 92h10a24 24 0 0 1 0 52h-18', 17, '#cfd6ee')}<path d="M36 70H184V118A74 72 0 0 1 36 118Z" fill="#fff"/><path d="M156 70H184V118A74 72 0 0 1 116 190C148 168 160 120 156 70Z" fill="#dfe4f5"/><ellipse cx="110" cy="70" rx="74" ry="17" fill="#fff"/><ellipse cx="110" cy="70" rx="63" ry="12" fill="${KM}"/><path d="M110 79c-16-6-22-12-10-15 5-1 8 1 10 3 2-2 5-4 10-3 12 3 6 9-10 15z" fill="${MI}"/>`, [106, 118]],
    capp: ['0 4 230 216', `${beine}${strich('M176 92h10a24 24 0 0 1 0 52h-18', 17, '#cfd6ee')}<path d="M44 72Q40 34 78 40Q92 14 122 32Q160 22 162 52Q182 56 176 74Z" fill="${MI}"/><g fill="${K}"><circle cx="86" cy="54" r="4"/><circle cx="112" cy="46" r="5"/><circle cx="138" cy="58" r="4"/><circle cx="104" cy="62" r="3"/></g><path d="M36 70H184V118A74 72 0 0 1 36 118Z" fill="#fff"/><path d="M156 70H184V118A74 72 0 0 1 116 190C148 168 160 120 156 70Z" fill="#dfe4f5"/>`, [106, 118]],
    latte: ['10 0 200 224', `${beine}<path d="M58 16H162L150 176A16 16 0 0 1 134 190H86A16 16 0 0 1 70 176Z" fill="${MI}"/><path d="M60.500 50H159.500L154 122Q110 138 66 122Z" fill="${KM}"/><path d="M65 116Q110 134 155 116L154 128Q110 146 66 128Z" fill="#dcae8c"/><path d="M134 16H162L150 176A16 16 0 0 1 134 190H112C130 150 136 80 134 16Z" fill="#1c13401c"/><path d="M58 16H162" stroke="#fff" stroke-width="9" stroke-linecap="round"/>`, [104, 92]],
    esp: ['0 40 230 180', `${beine}${strich('M160 108h8a18 18 0 0 1 0 38h-14', 14, '#cfd6ee')}<path d="M52 90H164V126A56 58 0 0 1 52 126Z" fill="#fff"/><path d="M142 90H164V126A56 58 0 0 1 112 184C136 166 146 130 142 90Z" fill="#dfe4f5"/><ellipse cx="108" cy="90" rx="56" ry="13" fill="#fff"/><ellipse cx="108" cy="90" rx="46" ry="9" fill="${K}"/><path d="M76 90q16-7 40-4" stroke="#d99a5b" stroke-width="5" fill="none" stroke-linecap="round"/>`, [104, 126]],
  }[g];
  return `<svg class="gefaess ${st ? `fig s-${st}` : ''}" ${gleit ? `data-gleit="${gleit}"` : ''} viewBox="${T[0]}" aria-hidden="true"><g class="wandel"><g class="bewegt">${T[1]}<g class="gesicht">${ges(T[2])}</g></g></g></svg>`;
}

const ICONS = {
  kreuz: '<path d="M6 6l12 12M18 6L6 18"/>',
  bohne: '<ellipse cx="12" cy="12" rx="6.200" ry="9" transform="rotate(32 12 12)"/><path d="M8 18.500c1-3.500 6.500-6 7.700-13"/>',
  uhr: '<circle cx="12" cy="13" r="8"/><path d="M12 8.500V13l3 2.500"/>', zurueck: '<path d="M14.500 5L7.500 12l7 7"/>',
  stift: '<path d="M4 20l1-4.500L16 4.500l3.500 3.500L8.500 19z"/>', drehen: '<path d="M19 12a7 7 0 1 1-2.300-5.200M17 3v4h-4"/>', buch: '<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M9 9h6M9 13h4"/>',
};
const icon = (n) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// Kaffeering: Rand aus zwei versetzten, leicht welligen Kreisen, dazu ein paar Spritzer
function ring(seed, g = 100) {
  const r = wuerfel(seed), kreis = (cx, cy, rad, w) => { const n = 28, p = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, q = rad + (r() - 0.5) * w; return [cx + Math.cos(a) * q, cy + Math.sin(a) * q]; }); return 'M' + p.map(([x, y], i) => { const [x2, y2] = p[(i + 1) % n]; return `${i ? '' : `${((x + x2) / 2).toFixed(1)} ${((y + y2) / 2).toFixed(1)}`}${i ? `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + x2) / 2).toFixed(1)} ${((y + y2) / 2).toFixed(1)}` : ''}`; }).join('') + `Q${p[0][0].toFixed(1)} ${p[0][1].toFixed(1)} ${((p[0][0] + p[1][0]) / 2).toFixed(1)} ${((p[0][1] + p[1][1]) / 2).toFixed(1)}Z`; };
  const a = r() * 6.28, spritz = Array.from({ length: 5 }, () => { const w = a + (r() - 0.5) * 1.6, d = 54 + r() * 26; return `<circle cx="${(60 + Math.cos(w) * d).toFixed(1)}" cy="${(60 + Math.sin(w) * d).toFixed(1)}" r="${(1 + r() * 3.4).toFixed(1)}"/>`; }).join('');
  return `<svg class="ring" viewBox="-20 -20 160 160" aria-hidden="true"><path fill-rule="evenodd" d="${kreis(60, 60, 47, 2.4)}${kreis(60 + Math.cos(a) * -2.6, 60 + Math.sin(a) * -2.6, 41, 2)}"/>${spritz}</svg>`;
}
// Klecks: runder Fleck mit Armen
function klecks(seed) {
  const r = wuerfel(seed), n = 9, p = Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * 6.283, q = i % 2 ? 31 + r() * 6 : 38 + r() * 12; return [60 + Math.cos(a) * q, 60 + Math.sin(a) * q]; });
  const m = (a, b) => `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  return `<svg class="klecks" viewBox="0 0 120 120" aria-hidden="true"><path d="M${m(p.at(-1), p[0])}${p.map((q, i) => `Q${q[0].toFixed(1)} ${q[1].toFixed(1)} ${m(q, p[(i + 1) % p.length])}`).join('')}Z"/><circle cx="${(8 + r() * 10).toFixed(0)}" cy="${(20 + r() * 60).toFixed(0)}" r="5"/><circle cx="106" cy="${(20 + r() * 70).toFixed(0)}" r="3.500"/></svg>`;
}
// Zuckerguss: Die Farbe der Theke läuft in die untere Fläche
function guss(seed = 3) {
  const r = wuerfel(seed); let d = 'M-20 -4V22', x = -20;
  while (x < 1900) { const b = 26 + r() * 30, l = 24 + (r() < 0.3 ? 22 + r() * 12 : r() * 14), f = 22 + r() * 60; d += `V${l.toFixed(0)}a${b / 2} ${b / 2} 0 0 0 ${b} 0V${(12 + 8).toFixed(0)}`; const q = 9; d += `a${q} ${q} 0 0 1 ${q} -${q}h${f.toFixed(0)}a${q} ${q} 0 0 1 ${q} ${q}`; x += b + f + 2 * q; }
  return `<svg class="guss" viewBox="0 0 1800 110" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path d="${d}V-4Z"/></svg>`;
}
const welle = '<svg viewBox="0 0 3840 1200" preserveAspectRatio="none" aria-hidden="true"><path d="M0 20' + 'q80 -28 160 0t160 0'.repeat(12) + 'V1200H0Z"/></svg>';
const kruemel = (n = 9) => `<span class="kruemel" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--x:${(i * 37) % 90 - 25}px;--y:${50 + ((i * 53) % 60)}px;--r:${i * 71}deg;--d:${(i * 29) % 120}ms"></i>`).join('')}</span>`;
const konfetti = (n = 14) => `<div class="konfetti" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i style="--f:${['#ffd53d', '#fff6ea', '#7ed3f2', '#a34a24', '#ff8fa6'][i % 5]};left:${(i * 41) % 100}%;--r:${i * 77}deg;--d:${((i * 173) % 700)}ms"></i>`).join('')}</div>`;

// Bohnenbild. Mit foto: nachgemachtes Packungsfoto auf Pastell, so wie Claude es liefern soll. Ohne: Tüte mit Gesicht.
const GRAD = { hell: ['#e9a860', '#8a4a1c'], mittel: ['#a65a30', '#ffe2b8'], dunkel: ['#5b2a1c', '#ffc78f'] };
function tuete(b, st = 'wartet') {
  const n = streu(b.name + b.roesterei), [f, z] = b.foto ?? GRAD[b.grad], id = `t-${b.id}`;
  const name = b.name.length > 10 && b.name.includes(' ') ? b.name.split(' ') : [b.name], gr = Math.min(36, 210 / Math.max(...name.map((t) => t.length)));
  const zwei = name.length > 1, sg = zwei ? Math.min(gr, 27) : gr, schrift = (o) => `<text x="160" y="${o + 21}" font-size="12.500" font-weight="700" letter-spacing="1.500">${b.roesterei.toUpperCase()}</text>${name.map((t, i) => `<text x="160" y="${o + (zwei ? 47 + i * 26 : b.roesterei ? 59 : 53)}" font-size="${sg}" font-weight="700" font-family="Fredoka">${t}</text>`).join('')}`;
  if (b.foto) return `<svg class="bild" viewBox="0 0 320 400" role="img" aria-label="Packung ${b.name}"><defs><linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".34"/><stop offset=".14" stop-color="#fff" stop-opacity=".22"/><stop offset=".3" stop-color="#000" stop-opacity=".05"/><stop offset=".72" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient><filter id="${id}s" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="11"/></filter></defs>
    <rect width="320" height="400" fill="${b.pastell}"/><ellipse cx="172" cy="352" rx="104" ry="18" fill="#2a1a3a" opacity=".38" filter="url(#${id}s)"/>
    <g transform="rotate(${n % 2 ? 5 : -5} 160 200)"><path id="${id}k" d="M66 72Q70 58 78 56H242Q250 58 254 72L260 336Q258 350 244 350H76Q62 350 60 336Z" fill="${f}"/><path d="M78 56H242L246 84H74Z" fill="#0003"/><path d="M60 330L96 306V350H76Q62 350 60 336Z M260 330L224 306V350H244Q258 350 260 336Z" fill="#0003"/><circle cx="160" cy="108" r="9" fill="#0004"/><circle cx="160" cy="108" r="4" fill="#0006"/>
    <rect x="84" y="150" width="152" height="122" rx="6" fill="${z}"/><g text-anchor="middle" fill="${f === '#e9e2d2' ? '#fff6ea' : f}">${schrift(158)}<text x="160" y="258" font-size="11" font-weight="700">250 g ganze Bohne</text></g>
    <path d="M66 72Q70 58 78 56H242Q250 58 254 72L260 336Q258 350 244 350H76Q62 350 60 336Z" fill="url(#${id})"/></g></svg>`;
  const muster = [`<path d="M0 8H24" stroke-width="7"/>`, `<circle cx="8" cy="8" r="4.500" stroke="none" fill="${z}"/>`, `<path d="M0 6Q6 0 12 6T24 6" stroke-width="4" fill="none"/>`, `<path d="M0 12L12 2L24 12" stroke-width="4.500" fill="none"/>`][n % 4];
  return `<svg class="bild" viewBox="0 0 320 400" role="img" aria-label="Gezeichnete Tüte ${b.name}"><defs><pattern id="${id}" width="24" height="18" patternUnits="userSpaceOnUse" stroke="${z}">${muster}</pattern></defs><rect width="320" height="400" fill="${b.pastell}"/><ellipse cx="160" cy="362" rx="106" ry="12" fill="#1c134026"/>
    <g class="fig s-${st}"><g class="bewegt">${strich('M126 340V364H110M194 340V364H210', 10, '#1c1340')}<path d="M70 82L86 60 102 78 118 60 134 78 150 60 166 78 182 60 198 78 214 60 230 78 250 84L258 324A20 20 0 0 1 238 346H82A20 20 0 0 1 62 324Z" fill="${f}"/><path d="M66 246H254.500L258 324A20 20 0 0 1 238 346H82A20 20 0 0 1 62 324Z" fill="url(#${id})" opacity=".55"/><path d="M70 82H250L251 104H69Z" fill="#0002"/><path d="M222 104H251L258 324A20 20 0 0 1 238 346H200C222 290 228 180 222 104Z" fill="#0002"/>
    <g transform="translate(160 150) scale(1.250)">${gesicht([0, 0], st, f)}</g><rect x="76" y="214" width="168" height="84" rx="16" fill="#fff6ea"/><g text-anchor="middle" fill="#1c1340">${schrift(214)}</g></g></g></svg>`;
}
// Ab und zu fällt ein Tropfen auf die Theke und zerplatzt
const tropfen = (l, d, p) => `<span class="tropfen" style="--l:${l}%;--d:${d}s;--p:${p}s" aria-hidden="true"><i></i>${klecks(l * 7)}</span>`;
