// PROTOTYP zu Ticket #32. Entschieden: Weltreise und Sammelalbum bleiben beide, als Reiter neben dem Regal. Der Globus ist verworfen und nur noch über ?welt=globus&zu=Weltkarte erreichbar.
// Umschaltbar über ?welt=reise|globus|album:
// A Weltreise (flache Karte, hineinfliegen), B Globus (drehen, die Figuren laufen oben), C Sammelalbum (Länder als Sticker).
const RANG = { offen: 0, schrank: 1, leer: 2 };
const beiLand = (k) => BOHNEN.filter((b) => (k === '??' ? !b.laender.length : b.laender.includes(k))).sort((a, b) => RANG[a.zustand] - RANG[b.zustand]);
const entdeckt = () => Object.keys(WELT.laender).filter((k) => beiLand(k).length).sort((a, b) => WELT.laender[a].x - WELT.laender[b].x);
const orte = () => [...entdeckt(), ...(beiLand('??').length ? ['??'] : [])];
const partner = (k) => (k && k !== '??' ? [...new Set(beiLand(k).flatMap((b) => b.laender))].filter((x) => x !== k) : []);
const landname = (k) => WELT.laender[k]?.name ?? 'Treibgut';
const ort = (k) => (k === '??' ? WELT.see : WELT.laender[k]);
// Auf der Karte steht immer die gezeichnete Tüte. Das Packungsfoto hat einen festen Hintergrund und erscheint erst auf der Bohnenkarte.
const tuetchen = (b) => tuete({ ...b, foto: null, id: `${b.id}-w` }, b.zustand === 'leer' ? 'schlaeft' : 'wartet');
const boje = '<svg class="boje" viewBox="0 0 120 40" aria-hidden="true"><ellipse cx="60" cy="20" rx="56" ry="17" fill="#fff6ea"/><path d="M14 10Q22 4 34 5V35Q20 34 12 29ZM86 5Q98 6 106 10V30Q98 34 86 35Z" fill="#ff5230"/><path d="M4 30q14 -9 28 0t28 0t28 0t28 0" fill="none" stroke="#7ed3f2" stroke-width="7" stroke-linecap="round"/></svg>';

const umschalter = (z) => `<div class="umschalter" role="group" aria-label="Ansicht"><button data-tun="geh:katalog" aria-pressed="${z.screen === 'katalog'}">Regal</button><button data-tun="reiterwelt:reise" aria-pressed="${z.screen === 'welt' && z.welt !== 'album'}">Weltkarte</button><button data-tun="reiterwelt:album" aria-pressed="${z.screen === 'welt' && z.welt === 'album'}">Album</button></div>`;
const stand = () => `<p class="stand rechts"><b><span class="zahl">${entdeckt().length}</span></b> von ${Object.keys(WELT.laender).length} Ländern</p>`;
const mischung = (b, k) => (b.laender.length > 1 ? `<p class="misch"><span>Auch in</span>${b.laender.filter((x) => x !== k).map((x) => `<button data-tun="land:${x}">${landname(x)}</button>`).join('')}</p>` : '');
function fundInhalt(z) {
  const b = beiLand(z.land);
  if (!b.length) return `<div class="fehlt"><svg viewBox="0 0 120 120" aria-hidden="true"><path d="${WELT.laender[z.land].umriss}"/></svg><p>Von hier war noch keine Tüte da.</p></div>`;
  return `${z.land === '??' ? '<p class="treib">Auf der Tüte steht keine Herkunft.</p>' : ''}<div class="fundkarten">${b.map((x) => `<div>${bohnenkarte(z, x)}${mischung(x, z.land)}</div>`).join('')}</div>`;
}
const fundBreite = (z) => [32, 32, 56, 64][Math.min(3, beiLand(z.land).length)];
const fund = (z) => (z.land ? `<aside class="fund" style="--w:${fundBreite(z) - 3.4}rem" aria-label="${landname(z.land)}"><div class="fundkopf"><h2 tabindex="-1">${landname(z.land)}${beiLand(z.land).length > 1 ? `<small>${beiLand(z.land).length} Bohnen</small>` : ''}</h2><button data-tun="land:" aria-label="Schließen">${icon('kreuz')}</button></div>${fundInhalt(z)}</aside>` : '');

// Eine Nadel ist eine Tüte über ihrem Land. Mehrere Bohnen: oben die offene, dahinter ein Stapel mit Zahl.
const nadel = (k, z, mehr = '') => { const b = beiLand(k), mit = partner(z.land).includes(k); return `<button class="nadel-b ${k === '??' ? 'treibt' : ''} ${b[0].zustand} ${k === z.land ? 'an' : z.land && !mit ? 'fern' : ''}" data-tun="land:${k}" data-k="${k}" ${mehr} aria-label="${landname(k)}, ${b.length} ${b.length > 1 ? 'Bohnen' : 'Bohne'}"><svg class="stiel" aria-hidden="true"><line/></svg><span class="pack">${b.length > 1 ? `<i class="stapel">${tuetchen(b[1])}</i>` : ''}<i>${tuetchen(b[0])}</i>${k === '??' ? boje : ''}${b.length > 1 ? `<em>${b.length}</em>` : ''}<b>${k === '??' ? 'Woher?' : landname(k)}</b></span></button>`; };
// Schiebt Tüten auseinander, die sich überdecken würden. p: [{x, y}] in Pixeln, ändert ox und oy.
function entzerre(p, w, h, rand) {
  for (const a of p) a.ox = a.oy = 0;
  for (let n = 0; n < 90; n++) { if (rand) for (const a of p) a.ox = Math.max(rand[0] - a.x, Math.min(rand[1] - a.x, a.ox)); for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) {
    const a = p[i], b = p[j], dx = b.x + b.ox - a.x - a.ox, dy = b.y + b.oy - a.y - a.oy, ux = w - Math.abs(dx), uy = h - Math.abs(dy);
    if (ux <= 0 || uy <= 0) continue;
    if (ux < uy) { const s = (dx < 0 ? -1 : 1) * ux * 0.26; a.ox -= s; b.ox += s; } else { const s = (dy < 0 ? -1 : 1) * uy * 0.26; a.oy -= s; b.oy += s; }
  } }
  return p;
}
const kasten = (d) => { const n = d.match(/-?[\d.]+/g).map(Number), x = n.filter((_, i) => !(i % 2)), y = n.filter((_, i) => i % 2); return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)]; };

const WELTEN = {
  reise: { name: 'A: Weltreise', html(z) {
    const { breite: W, hoehe: H, rem } = z, kopf = (z.schmal ? 9 : 10) * rem, zu = !!z.land;
    const key = [z.land, W, H].join('|');
    if (z.blickKey !== key) { // Ausschnitt neu bestimmen: ganze Welt oder das Land samt Mischungspartnern
      let k, mx, my, cx = W / 2, cy = (H + kopf) / 2;
      if (!zu) { k = z.schmal ? (H - kopf) / 400 : Math.min(W / 790, (H - kopf) / 300); const o = ort(z.warLand ?? offeneBohne()?.laender[0] ?? 'ET'); mx = z.schmal ? o.x : 515; my = z.schmal ? 225 : 240; }
      else {
        const a = z.land === '??' ? [WELT.see.x - 60, WELT.see.y - 60, WELT.see.x + 60, WELT.see.y + 40] : kasten(WELT.laender[z.land].d), weit = partner(z.land).length;
        const platzW = z.schmal ? W : W - fundBreite(z) * rem, platzH = z.schmal ? H * 0.46 - kopf : H - kopf;
        k = Math.min((z.schmal ? 3 : 4) * (weit ? 0.6 : 1), (platzW * 0.82) / (a[2] - a[0]), (platzH * 0.66) / (a[3] - a[1])); mx = (a[0] + a[2]) / 2; my = (a[1] + a[3]) / 2; cx = platzW / 2; cy = kopf + platzH * 0.56;
      }
      Object.assign(z, { blickKey: key, blick: { k, x: cx - mx * k, y: cy - my * k }, schub: { x: 0, y: 0 } });
    }
    const { k, x, y } = z.blick, bw = (z.schmal ? 7.6 : 10.6) * rem, bh = (z.schmal ? 9.5 : 12.6) * rem;
    const p = entzerre(orte().map((l) => ({ l, x: ort(l).x * k + x, y: ort(l).y * k + y })), bw, bh, zu || z.schmal ? null : [5.6 * rem, W - 5.6 * rem]);
    const faden = partner(z.land).map((l) => { const a = ort(z.land), b = ort(l), h = Math.hypot(a.x - b.x, a.y - b.y) * 0.22; return `<path class="faden" d="M${a.x} ${a.y}Q${(a.x + b.x) / 2} ${(a.y + b.y) / 2 - h} ${b.x} ${b.y}"/>`; }).join('');
    const flaeche = (l) => { const da = beiLand(l).length; return `<path class="kland ${da ? 'da' : 'offenplatz'} ${l === z.land ? 'an' : ''}" d="${WELT.laender[l].d}" data-tun="land:${l}"/>`; };
    const teile = [['a', 'Amerika', 285], ['f', 'Afrika', 565], ['s', 'Asien', 760]];
    return `<section class="reise ${zu ? 'nah' : ''}" data-zieh="reise"><div class="schiebe" style="transform:translate(${z.schub.x}px,${z.schub.y}px)">
      <div class="flaeche" style="--k:${k.toFixed(3)};transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(3)})"><svg viewBox="0 0 1000 480" width="1000" height="480" role="img" aria-label="Weltkarte">
        <rect class="guertel" x="-600" y="187" width="2200" height="150"/>
        <path class="kante" d="${WELT.land}"/><path class="landmasse" d="${WELT.land}"/>${Object.keys(WELT.laender).sort((a, b) => (a === z.land) - (b === z.land)).map(flaeche).join('')}${faden}</svg></div>
      ${LEBEN.html(z, `transform:translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${k.toFixed(3)})`, k)}
      <div class="nadeln">${p.map((q) => nadel(q.l, z, `style="transform:translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px);--ox:${q.ox.toFixed(1)}px;--oy:${q.oy.toFixed(1)}px;z-index:${Math.round(q.y + q.oy) + (q.l === z.land ? 2000 : 0)}"`).replace('<line/>', `<line x2="${q.ox.toFixed(1)}" y2="${q.oy.toFixed(1)}"/>`)).join('')}</div></div></section>
      ${zu ? '' : `<div class="erdteile">${teile.map(([t, n, mx]) => `<button data-tun="flieg:${mx}">${n}<b>${entdeckt().filter((l) => WELT.laender[l].teil === t ).length}</b></button>`).join('')}</div>`}`;
  }, danach: (el, z) => LEBEN.danach(el, z) },

  globus: { name: 'B: Globus', html(z) {
    const l = Object.keys(WELT.laender);
    return `<section class="globus" data-zieh="globus"><div class="laeufer">${PERSONEN.slice(0, 3).map((p, i) => `<i style="--w:${(i - 1) * (z.schmal ? 17 : 13)}deg">${fig(p.figur)}</i>`).join('')}</div>
      <svg class="kugel" aria-hidden="true"><g class="ball"><circle class="meer"/><path class="kante"/><path class="landmasse"/>${l.map((k) => `<path class="kland ${beiLand(k).length ? 'da' : ''} ${k === z.land ? 'an' : ''}" data-k="${k}" data-tun="land:${k}"/>`).join('')}<path class="faden"/><path class="schatten"/></g></svg>
      <div class="nadeln">${orte().map((k) => nadel(k, z)).join('')}</div></section>
      <div class="schritte ${z.land ? 'an' : ''}">${knopf('schritt:-1', '←', 'klein', 'aria-label="Voriges Land"')}<b aria-live="polite">${z.land ? landname(z.land) : 'Dreh mich!'}</b>${knopf('schritt:1', '→', 'klein', 'aria-label="Nächstes Land"')}</div>`;
  }, danach: (el, z) => GLOBUS.setze(el, z) },

  album: { name: 'C: Sammelalbum', html(z) {
    const bild = (k, i) => { const b = beiLand(k), l = WELT.laender[k]; return b.length ? `<li><button class="stick da ${b[0].zustand}" data-tun="land:${k}" data-k="${k}" style="--w:${((i * 37) % 7) - 3}deg"><strong class="neuschild">Neu!</strong><svg class="umriss" viewBox="0 0 120 120" aria-hidden="true"><path class="rand" d="${l.umriss}"/><path d="${l.umriss}"/></svg><i class="pack">${tuetchen(b[0])}</i>${b.length > 1 ? `<em>${b.length}</em>` : ''}<b>${l.name}</b></button></li>` : `<li class="stick leerplatz"><svg class="umriss" viewBox="0 0 120 120" aria-hidden="true"><path d="${l.umriss}"/></svg><b>${l.name}</b></li>`; };
    const teil = (t, n) => { const ks = Object.keys(WELT.laender).filter((k) => WELT.laender[k].teil === t).sort((a, b) => !!beiLand(b).length - !!beiLand(a).length); return `<section class="erdteil"><h2>${n}<small><span class="zahl">${ks.filter((k) => beiLand(k).length).length}</span> von ${ks.length}</small></h2><ul>${ks.map(bild).join('')}</ul></section>`; };
    const o = beiLand('??');
    return `<div class="album">${teil('a', 'Amerika')}${teil('f', 'Afrika')}${teil('s', 'Asien und Pazifik')}${o.length ? `<section class="erdteil"><h2>Treibgut</h2><ul><li><button class="stick treib da" data-tun="land:??"><i class="pack">${tuetchen(o[0])}${boje}</i><b>Woher?</b></button></li></ul></section>` : ''}</div>`;
  } },
};
SCREENS.welt = (z) => { SCREENS.danach = (el) => WELTEN[z.welt].danach?.(el, z); return `<header class="kopf">${zurueck()}<h1 tabindex="-1">Bohnen</h1>${umschalter(z)}${stand()}</header>${WELTEN[z.welt].html(z)}${z.welt === 'album' ? '' : fund(z)}`; };
DIALOGE.land = (z) => `<div class="fund" style="--w:${fundBreite(z) - 3.4}rem"><div class="fundkopf"><h2 tabindex="-1">${landname(z.land)}${beiLand(z.land).length > 1 ? `<small>${beiLand(z.land).length} Bohnen</small>` : ''}</h2><button data-tun="land:" aria-label="Schließen">${icon('kreuz')}</button></div>${fundInhalt(z)}</div>`;

// Der Globus läuft in einer eigenen Schleife und schreibt nur Pfade und Positionen
const GLOBUS = (() => {
  const g = { lon: 20, lat: -20, zlon: 20, zlat: -20, x: null, zx: 0, neu: true, zieht: false }; let el = null, z = null, bew = 0;
  const kurz = (d) => ((d + 540) % 360) - 180;
  function setze(e, zu) {
    el = e.querySelector('.globus'); z = zu; const { breite: W, rem } = z;
    const platz = z.land && !z.schmal ? W - fundBreite(z) * rem : W; g.zx = platz / 2;
    if (z.land !== g.land) { g.land = z.land; if (z.land) { const [lo, la] = ort(z.land).mitte; const ps = partner(z.land).map((k) => ort(k).mitte); const m = ps.length ? D3.geoInterpolate([lo, la], ps[0])(0.12) : [lo, la]; g.zlon = g.lon + kurz(m[0] - g.lon); g.zlat = m[1] - (z.schmal ? 30 : 20); } }
    if (g.x === null) { g.x = g.zx; const o = ort(offeneBohne()?.laender[0] ?? 'ET').mitte; if (!z.land) { g.zlon = o[0] + 4; g.zlat = -16; } g.lon = z.ruhig ? g.zlon : g.zlon - 140; g.lat = g.zlat; }
    g.neu = true; male();
  }
  function male() {
    if (!el?.isConnected) return;
    const { rem, hoehe: H, breite: W } = z, R = (z.schmal ? 25 : 46) * rem, cy = (z.schmal ? 42 : 66.5) * rem, cx = g.x, q = (s) => el.querySelector(s);
    const proj = D3.geoOrthographic().rotate([-g.lon, -g.lat]).scale(R).translate([cx, cy]).clipAngle(90).precision(1), pfad = D3.geoPath(proj);
    const svg = q('.kugel'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('width', W); svg.setAttribute('height', H);
    const m = q('.meer'); m.setAttribute('cx', cx); m.setAttribute('cy', cy); m.setAttribute('r', R);
    const d = pfad(WELT.geo) ?? ''; q('.landmasse').setAttribute('d', d); q('.kante').setAttribute('d', d);
    for (const p of el.querySelectorAll('.kland')) p.setAttribute('d', pfad(WELT.laender[p.dataset.k].geo) ?? '');
    q('.schatten').setAttribute('d', `M${cx + R * 0.45} ${cy - R * 0.893}A${R} ${R} 0 0 1 ${cx + R * 0.45} ${cy + R * 0.893}Q${cx + R * 1.12} ${cy} ${cx + R * 0.45} ${cy - R * 0.893}Z`);
    q('.faden').setAttribute('d', z.land ? partner(z.land).map((k) => pfad({ type: 'LineString', coordinates: [ort(z.land).mitte, ort(k).mitte] }) ?? '').join('') : '');
    el.style.setProperty('--cx', `${cx}px`); el.style.setProperty('--oben', `${cy - R}px`); el.style.setProperty('--R', `${R}px`);
    const mitte = [g.lon, g.lat], p = [];
    for (const n of el.querySelectorAll('.nadel-b')) { const o = ort(n.dataset.k).mitte, w = D3.geoDistance(mitte, o), [x, y] = proj(o) ?? [0, 0], da = w < 1.38 && y < H - 9 * rem; n.classList.toggle('hinten-b', !da); if (da) p.push({ n, x, y }); }
    entzerre(p, (z.schmal ? 7.6 : 10.6) * rem, (z.schmal ? 9.5 : 12.6) * rem);
    for (const { n, x, y, ox, oy } of p) { n.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; n.style.setProperty('--ox', `${ox.toFixed(1)}px`); n.style.setProperty('--oy', `${oy.toFixed(1)}px`); n.style.zIndex = Math.round(y + oy) + (n.dataset.k === z.land ? 2000 : 0); const l = n.querySelector('line'); l.setAttribute('x2', ox.toFixed(1)); l.setAttribute('y2', oy.toFixed(1)); }
  }
  requestAnimationFrame(function takt() {
    requestAnimationFrame(takt); if (!el?.isConnected) { g.x = null; g.land = undefined; return; }
    const a = z.ruhig ? 1 : g.zieht ? 0.5 : 0.09, dl = g.zlon - g.lon, dp = g.zlat - g.lat, dx = g.zx - g.x;
    if (Math.abs(dl) + Math.abs(dp) + Math.abs(dx) > 0.05) { g.lon += dl * a; g.lat += dp * a; g.x += dx * a; male(); bew = 12; }
    el.classList.toggle('rollt', --bew > 0 && Math.abs(dl) > 0.6);
    if (Math.abs(dl) > 0.6) el.style.setProperty('--sinn', dl > 0 ? 1 : -1);
  });
  return { setze, zieh(dx, dy) { const s = 57.3 / ((z.schmal ? 25 : 46) * z.rem); g.zieht = true; g.zlon -= dx * s; g.zlat = Math.max(-60, Math.min(35, g.zlat + dy * s)); }, los(vx, vy) { g.zieht = false; g.zlon -= vx * 3; g.zlat = Math.max(-60, Math.min(35, g.zlat + vy)); } };
})();
