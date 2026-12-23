// PROTOTYP. Übernommen aus dem Branch prototype/avatare (#29), nur Beine und Arme haben jetzt var(--glieder). Zehn eigene Kaffee-Figuren. h = Hautfarbe, s = Schatten. Fläche 220 × 236, Füße bei y = 228.
// g = Mitte zwischen den Augen, w = Breite eines Winkfold-Gesichts, k = Punkt für die Kopfbedeckung.
const TINTE = '#1c1340';
const BEINE = (x1 = 84, x2 = 136, y = 190) => `<path d="M${x1} ${y}V228H${x1 - 14}M${x2} ${y}V228H${x2 + 14}" fill="none" stroke="var(--glieder)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`;
const KOERPER = {
  bohne: { name: 'Bohne', h: '#a34a24', g: [107, 108], w: 100, k: [110, 20], arme: [36, 184, 126],
    svg: (h, s) => `${BEINE()}<ellipse cx="110" cy="112" rx="76" ry="96" fill="${h}"/><path d="M150 40C186 84 182 158 140 196C160 150 166 90 150 40Z" fill="${s}"/><path d="M116 18C92 40 126 54 108 74" fill="none" stroke="${s}" stroke-width="9" stroke-linecap="round"/>` },
  tropfen: { name: 'Milchtropfen', h: '#fff6ea', g: [110, 122], w: 104, k: [110, 34], arme: [38, 182, 140],
    svg: (h, s) => `${BEINE()}<path d="M110 8C150 62 186 100 186 136A76 66 0 0 1 34 136C34 100 70 62 110 8Z" fill="${h}"/><path d="M150 62C172 90 186 114 186 136A76 66 0 0 1 116 202C158 176 168 120 150 62Z" fill="${s}"/>` },
  wuerfel: { name: 'Zuckerwürfel', h: '#7ed3f2', g: [104, 112], w: 108, k: [104, 42], arme: [34, 186, 130],
    svg: (h, s) => `${BEINE()}<rect x="32" y="40" width="156" height="158" rx="30" fill="${h}"/><path d="M150 40H158A30 30 0 0 1 188 70V168A30 30 0 0 1 158 198H112C152 178 160 110 150 40Z" fill="${s}"/><path d="M56 68h20M56 68v18" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none"/>` },
  tasse: { name: 'Tasse', h: '#ffd53d', g: [98, 118], w: 98, k: [102, 58], arme: [30, 172, 132],
    svg: (h, s) => `${BEINE(78, 126)}<path d="M168 92h14a22 22 0 0 1 0 50h-20" fill="none" stroke="${s}" stroke-width="17" stroke-linecap="round"/><path d="M28 66H176V126A74 72 0 0 1 28 126Z" fill="${h}"/><path d="M144 66H176V126A74 72 0 0 1 104 198C142 178 150 120 144 66Z" fill="${s}"/><ellipse cx="102" cy="66" rx="74" ry="17" fill="${h}"/><ellipse cx="102" cy="66" rx="62" ry="11" fill="#6d2f1c"/><path d="M80 66q22 -9 44 0q-22 9 -44 0z" fill="#fff6ea"/><path d="M82 36q-10 -12 0 -22M118 36q-10 -12 0 -22" fill="none" stroke="#fff6ea" stroke-width="8" stroke-linecap="round"/>` },
  kaennchen: { name: 'Milchkännchen', h: '#c3cbe6', g: [104, 112], w: 96, k: [112, 46], arme: [46, 166, 138],
    svg: (h, s) => `${BEINE()}<path d="M160 78h12a22 22 0 0 1 22 24v28a24 24 0 0 1 -24 24h-6" fill="none" stroke="${s}" stroke-width="16" stroke-linecap="round"/><path d="M60 46L20 34Q30 74 52 96Z" fill="${h}"/><path d="M56 44H162L174 174A24 24 0 0 1 150 200H68A24 24 0 0 1 44 174Z" fill="${h}"/><path d="M134 44H162L174 174A24 24 0 0 1 150 200H112C144 170 146 100 134 44Z" fill="${s}"/><path d="M40 42Q110 20 160 45Q110 60 40 42Z" fill="#fff"/>` },
  siebtraeger: { name: 'Siebträger', h: '#8f9ac4', g: [92, 118], w: 96, k: [94, 54], arme: [30, 156, 140],
    svg: (h, s) => `${BEINE(70, 118)}<rect x="150" y="60" width="66" height="26" rx="13" fill="#6d2f1c"/><path d="M28 80H160V132A66 66 0 0 1 28 132Z" fill="${h}"/><path d="M130 80H160V132A66 66 0 0 1 98 198C130 176 136 124 130 80Z" fill="${s}"/><rect x="16" y="54" width="156" height="34" rx="14" fill="${s}"/><path d="M34 71H96" stroke="#fff" stroke-width="7" stroke-linecap="round" opacity=".7"/>` },
  mokka: { name: 'Mokkakanne', h: '#8fdcae', g: [104, 92], w: 88, k: [110, 34], arme: [64, 156, 126],
    svg: (h, s) => `${BEINE()}<path d="M160 72h34l-10 62" fill="none" stroke="${TINTE}" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/><path d="M58 62L26 68L62 104Z" fill="${h}"/><path d="M50 58H170L154 146H66Z" fill="${h}"/><path d="M138 58H170L154 146H118Q136 100 138 58Z" fill="${s}"/><path d="M50 58L110 32L170 58Z" fill="${s}"/><circle cx="110" cy="28" r="11" fill="${TINTE}"/><path d="M68 152H152L168 200H52Z" fill="${h}"/><path d="M126 152H152L168 200H126Z" fill="${s}"/><path d="M62 149H158" stroke="${TINTE}" stroke-width="9" stroke-linecap="round"/>` },
  croissant: { name: 'Croissant', h: '#f7a83b', g: [110, 90], w: 88, k: [110, 34], arme: [24, 196, 126],
    svg: (h, s) => `${BEINE(88, 132, 132)}<path d="M18 176C4 96 46 32 110 32S216 96 202 176C200 196 178 196 170 176C158 150 138 144 110 144S62 150 50 176C42 196 20 196 18 176Z" fill="${h}"/><path d="M156 46C196 70 210 126 202 176C200 196 178 196 170 176C166 166 160 159 152 154C182 126 176 78 156 46Z" fill="${s}"/><path d="M62 52Q44 92 58 156M158 52Q176 92 162 156M24 112Q40 118 48 134M196 112Q180 118 172 134" fill="none" stroke="${s}" stroke-width="7" stroke-linecap="round"/>` },
  becher: { name: 'Pappbecher', h: '#ff7a5c', g: [104, 118], w: 96, k: [110, 28], arme: [52, 168, 140],
    svg: (h, s) => `${BEINE()}<path d="M44 66H176L160 200H60Z" fill="${h}"/><path d="M144 66H176L160 200H118Q146 130 144 66Z" fill="${s}"/><rect x="56" y="26" width="108" height="30" rx="12" fill="#fff6ea"/><rect x="34" y="46" width="152" height="28" rx="13" fill="#fff6ea"/><path d="M150 46H173A13 13 0 0 1 173 74H150Z" fill="#ffd9c9"/>` },
  keks: { name: 'Keks', h: '#e3a35f', g: [100, 108], w: 100, k: [92, 30], arme: [28, 188, 128],
    svg: (h, s) => `${BEINE()}<path d="M152 34A26 26 0 0 0 176 66A24 24 0 0 0 194 94A86 86 0 1 1 152 34Z" fill="${h}"/><path d="M194 94A86 86 0 0 1 116 200C164 176 178 128 176 66A24 24 0 0 0 194 94Z" fill="${s}"/><g fill="#6d2f1c"><circle cx="58" cy="70" r="8"/><circle cx="112" cy="54" r="9"/><circle cx="46" cy="146" r="8"/><circle cx="150" cy="172" r="8"/><circle cx="90" cy="182" r="7"/><circle cx="168" cy="126" r="7"/></g>` },
};
const FARBEN = { kaffee: '#a34a24', milch: '#fff6ea', himmel: '#7ed3f2', sonne: '#ffd53d', minze: '#8fdcae', flieder: '#b9a2ff' };
const KOPF = {
  ohne: () => '',
  muetze: (x, y) => `<g transform="translate(${x} ${y})"><path d="M-44 12A44 42 0 0 1 44 12Z" fill="#1c2796"/><rect x="-52" y="4" width="104" height="20" rx="10" fill="#ffd53d"/><circle cy="-34" r="13" fill="#ffd53d"/></g>`,
  krone: (x, y) => `<g transform="translate(${x} ${y})"><path d="M-42 16L-48 -28L-22 -8L0 -36L22 -8L48 -28L42 16Z" fill="#ffd53d" stroke="#1c1340" stroke-width="6" stroke-linejoin="round"/></g>`,
  blume: (x, y) => `<g transform="translate(${x + 36} ${y + 14})">${[0, 72, 144, 216, 288].map((a) => `<circle cx="0" cy="-17" r="14" fill="#ff5230" transform="rotate(${a})"/>`).join('')}<circle r="11" fill="#ffd53d"/></g>`,
};
const schatten = (h) => `oklch(from ${h} calc(l - .11) calc(c + .015) h)`;
const armeSieg = ([l, r, y]) => `<path class="arm" style="transform-origin:110px ${y}px" d="M${l + 6} ${y}Q${l - 22} ${y - 14} ${l - 18} ${y - 52}M${r - 6} ${y}Q${r + 22} ${y - 14} ${r + 18} ${y - 52}" fill="none" stroke="var(--glieder)" stroke-width="9" stroke-linecap="round"/>`;

// Eigenes Gesicht für Variante A, gezeichnet je Stimmung.
function gesicht([x, y], st, haut) {
  const l = x - 23, r = x + 23, strich = (d, b = 7) => `<path d="${d}" fill="none" stroke="${TINTE}" stroke-width="${b}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const auge = (cx, dx = 0, dy = 0, p = 9) => `<circle cx="${cx}" cy="${y}" r="17" fill="#fff"/><circle class="pupille" cx="${cx + dx}" cy="${y + dy}" r="${p}" fill="${TINTE}"/>`;
  const lid = (cx) => `<circle class="lid" cx="${cx}" cy="${y}" r="18" fill="${haut}"/>`;
  const wangen = `<circle cx="${x - 46}" cy="${y + 25}" r="10" fill="#ff8fa6"/><circle cx="${x + 46}" cy="${y + 25}" r="10" fill="#ff8fa6"/>`;
  const m = y + 32;
  return {
    wartet: `${auge(l)}${auge(r)}${lid(l)}${lid(r)}${strich(`M${x - 16} ${m}Q${x} ${m + 20} ${x + 16} ${m}`)}`,
    laeuft: `${auge(l, 4, -7)}${auge(r, 4, -7)}${lid(l)}${lid(r)}<ellipse cx="${x}" cy="${m + 6}" rx="10" ry="12" fill="${TINTE}"/>`,
    fragt: `${auge(l, 6, -3)}${auge(r, 6, -3)}${lid(l)}${lid(r)}${strich(`M${l - 16} ${y - 25}L${l + 12} ${y - 23}M${r - 12} ${y - 32}Q${r + 4} ${y - 40} ${r + 18} ${y - 28}`)}${strich(`M${x - 12} ${m + 8}L${x + 14} ${m + 3}`)}`,
    sieg: `${wangen}${strich(`M${l - 14} ${y + 5}Q${l} ${y - 18} ${l + 14} ${y + 5}M${r - 14} ${y + 5}Q${r} ${y - 18} ${r + 14} ${y + 5}`, 8)}<path d="M${x - 23} ${m - 9}H${x + 23}A23 25 0 0 1 ${x - 23} ${m - 9}Z" fill="${TINTE}"/><ellipse cx="${x}" cy="${m + 8}" rx="11" ry="6" fill="#ff5f6d"/>`,
    pech: `${auge(l, 0, 3, 5)}${auge(r, 0, 3, 5)}${lid(l)}${lid(r)}${strich(`M${l - 16} ${y - 20}L${l + 10} ${y - 29}M${r + 16} ${y - 20}L${r - 10} ${y - 29}`)}${strich(`M${x - 24} ${m + 6}q6 -10 12 0t12 0t12 0t12 0`, 6)}<path class="perle" d="M${r + 32} ${y - 36}q14 20 0 26q-14 -6 0 -26z" fill="#4db8ea"/>`,
    schlaeft: `${strich(`M${l - 13} ${y}Q${l} ${y + 15} ${l + 13} ${y}M${r - 13} ${y}Q${r} ${y + 15} ${r + 13} ${y}`)}<circle cx="${x}" cy="${m + 4}" r="7" fill="${TINTE}"/>`,
  }[st];
}
