// PROTOTYP. Bohnzo, „Das Maul“ aus prototype/logo/logos.mjs (#23), zerlegt in Teile, die sich einzeln bewegen lassen. Bewegt wird nur per CSS, damit er auch kaut, solange die App noch lädt.
const bohnzo = (() => {
  const HIMBEER = '#ee2f6b', TIEFROT = '#c0144f', MILCH = '#fff6ea', TIEF = '#1c1340', r1 = (v) => Math.round(v * 10) / 10;
  const mitte = (t) => 214 + 52 * (1 - (2 * t - 1) ** 2) - 30 + 15 * Math.sin(2 * Math.PI * t) - 20 * t, dicke = (t, max) => max * Math.max(0, 1 - Math.abs(2 * t - 1) ** 2.6) ** 0.55;
  const maul = (t, v, max) => [48 + t * 504, mitte(t) + (v * 2 - 1) * dicke(t, max)].map(r1).join(' ');
  const form = (max, n = 60) => { const o = [], u = []; for (let i = 0; i <= n; i++) { o.push(maul(i / n, 0, max)); u.unshift(maul(i / n, 1, max)); } return `M${o.join('L')}L${u.join('L')}Z`; };
  // Zähne wie im App-Icon, nur waagerecht geteilt: v0 bis v1. Geschlossen sehen beide Hälften aus wie im Logo.
  const zaehne = (v0, v1, n = 5, max = 74, von = 0.055, bis = 0.945, luecke = 0.024) => { const w = (bis - von - luecke * (n - 1)) / n; return Array.from({ length: n }, (_, i) => { const a = von + i * (w + luecke), P = []; for (let j = 0; j <= 8; j++) P.push(maul(a + (w * j) / 8, v0, max)); for (let j = 8; j >= 0; j--) P.push(maul(a + (w * j) / 8, v1, max)); return `<path d="M${P.join('L')}Z"/>`; }).join(''); };
  const OBEN = zaehne(0, 0.5), UNTEN = zaehne(0.5, 1), DUNKEL = form(85);
  const bohne = '<ellipse rx="30" ry="40" fill="#a34a24"/><path d="M5 -38C-14 -18 14 10 -4 38" fill="none" stroke="#5f2410" stroke-width="8" stroke-linecap="round"/>';
  const DING = {
    // Ein Kaffeelöffel steht senkrecht zwischen den Zähnen
    loeffel: '<g class="bz-ding"><g transform="translate(296 236) rotate(7) scale(1.12)"><path d="M0 40V-66" stroke="#8f9ac4" stroke-width="24" stroke-linecap="round"/><path d="M-6 30V-62" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".6"/><ellipse cy="62" rx="44" ry="50" fill="#8f9ac4"/><ellipse cx="-3" cy="58" rx="31" ry="37" fill="#c3cbe6"/></g></g>',
    // Er hat den Stecker erwischt, das Kabel hängt heraus
    stecker: '<g class="bz-ding"><path d="M350 246C452 262 512 310 486 366S560 440 690 412" fill="none" stroke="#1c2796" stroke-width="24" stroke-linecap="round"/><g transform="translate(280 234) rotate(8) scale(1.5)"><path d="M-74 -19H-34M-74 19H-34" stroke="#c3cbe6" stroke-width="13" stroke-linecap="round"/><path d="M-36 -46H12Q52 -40 54 0Q52 40 12 46H-36Z" fill="#ffd53d" stroke="#1c1340" stroke-width="6" stroke-linejoin="round"/><path d="M-14 -22V22M4 -22V22" stroke="#d9a800" stroke-width="7" stroke-linecap="round"/></g></g>',
  };
  return (art) => {
    const ding = DING[art] ?? '', auge = (x, y, r, dx, dy, p) => `<circle cx="${x}" cy="${y}" r="${r + 13}" fill="${HIMBEER}"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle class="bz-pup" cx="${x + dx}" cy="${y + dy}" r="${p}" fill="${TIEF}"/>`;
    const pup = ding ? [[14, 20], [-22, 24]] : [[16, 10], [-20, 14]];
    return `<svg class="bohnzo bz-${art}" viewBox="-20 -30 644 420" aria-hidden="true"><g class="bz-alles">
      <path d="M12 214C6 112 128 62 296 62C466 62 596 104 590 204C584 312 452 366 292 366C132 366 18 316 12 214Z" fill="${HIMBEER}"/><path d="M590 204C584 312 452 366 292 366C230 366 172 358 126 342C330 352 520 300 566 142C582 160 591 181 590 204Z" fill="${TIEFROT}"/>
      <circle class="bz-backe bz-l" cx="58" cy="250" r="62" fill="${HIMBEER}"/><circle class="bz-backe bz-r" cx="540" cy="238" r="62" fill="${TIEFROT}"/>
      <g class="bz-augen">${auge(212, 66, 45, ...pup[0], 19)}${auge(352, 54, 58, ...pup[1], 22)}</g>
      <path class="bz-o" d="${DUNKEL}" fill="${TIEF}" stroke="${TIEF}" stroke-width="6"/><path class="bz-u" d="${DUNKEL}" fill="${TIEF}" stroke="${TIEF}" stroke-width="6"/>
      ${art === 'kaut' ? `<g class="bz-bohne">${bohne}</g>` : ''}
      <g class="bz-o" fill="${MILCH}" stroke="${MILCH}" stroke-width="5" stroke-linejoin="round">${OBEN}</g><g class="bz-u" fill="${MILCH}" stroke="${MILCH}" stroke-width="5" stroke-linejoin="round">${UNTEN}</g>${ding}
      ${art === 'kaut' ? '<g class="bz-kruemel" fill="#a34a24"><circle cx="190" cy="300" r="8"/><circle cx="300" cy="322" r="10"/><circle cx="420" cy="296" r="7"/></g>' : ''}</g></svg>`;
  };
})();
const ladeschirm = () => `<div class="laden" role="status"><div class="laden-mitte">${bohnzo('kaut')}<p>Einen Moment …</p><span class="drei" aria-hidden="true"><i></i><i></i><i></i></span></div></div>`;
