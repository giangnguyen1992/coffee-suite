// PROTOTYP. Leben auf der Weltkarte und der Moment, wenn ein Land dazukommt (#24). Alles hier ist Zierde: kein Element nimmt Tipps an.
const LEBEN = (() => {
  const WOLKE = '<svg viewBox="0 0 120 50" aria-hidden="true"><path d="M22 44A18 18 0 0 1 24 9Q34 10 38 15A24 24 0 0 1 82 14A16 16 0 0 1 102 44Z"/></svg>';
  const SCHIRM = '<svg class="schirm" viewBox="0 0 160 130" aria-hidden="true"><path d="M14 62L80 128L146 62M58 60L80 128L102 60" fill="none" stroke="#1c1340" stroke-width="3.5"/><path d="M6 66A74 62 0 0 1 154 66Q134 52 117 66Q98 52 80 66Q62 52 43 66Q26 52 6 66Z" fill="#fff6ea"/><path d="M43 66Q46 18 80 4Q114 18 117 66Q98 52 80 66Q62 52 43 66Z" fill="#ee2f6b"/></svg>';
  // Strauch: mit Kirschen, wo schon eine Bohne herkam, sonst nur Blätter
  const strauch = (kirschen) => `<svg viewBox="0 0 60 70" aria-hidden="true"><path d="M30 68V26" stroke="#5f2410" stroke-width="5" stroke-linecap="round"/><g fill="#1f8a5b"><path d="M30 56Q8 58 4 42Q24 38 30 56ZM30 56Q52 58 56 42Q36 38 30 56Z"/><path d="M30 38Q10 40 7 24Q26 20 30 38ZM30 38Q50 40 53 24Q34 20 30 38Z" fill="#2fae72"/><path d="M30 26Q18 14 30 2Q42 14 30 26Z" fill="#57cc8f"/></g>${kirschen ? '<g fill="#ee2f6b"><circle cx="23" cy="57" r="5"/><circle cx="37" cy="55" r="5"/><circle cx="24" cy="39" r="4.500"/><circle cx="36" cy="40" r="4.500"/></g>' : ''}</svg>`;
  // Punkte im Land, möglichst weit auseinander und nicht unter der Tüte
  const stift = document.createElement('canvas').getContext('2d'), gemerkt = {};
  // Kleine Länder bekommen kleinere Sträucher, damit auch dort etwas wächst
  const beete = (k, rem, mass) => gemerkt[`${k}|${rem}|${mass}`] ??= [1, 0.72, 0.5].map((g) => ({ g, punkte: suche(k, rem * g, mass, rem) })).concat({ g: 0.72, punkte: daneben(k, rem, mass) }).reduce((a, b) => (a.punkte.length >= 3 || b.punkte.length <= a.punkte.length ? a : b));
  // Passt nichts ins Land, stehen sie um die Tüte herum, aber nie im Wasser
  const daneben = (k, rem, mass) => { const l = WELT.laender[k], alles = new Path2D(WELT.land); alles.addPath(new Path2D(l.d)); return [[-6.4, 0.6], [6.4, 0.6], [-7.4, -4.5], [7.4, -4.5], [-3.4, 5.6], [3.4, 5.6], [0, 7.4], [-8, 4], [8, 4]].map(([a, b]) => [l.x + (a * rem) / mass, l.y + (b * rem) / mass]).filter(([x, y]) => stift.isPointInPath(alles, x, y)).slice(0, 3); };
  const suche = (k, rem, mass, voll) => {
    const l = WELT.laender[k], p = new Path2D(l.d), [x0, y0, x1, y1] = kasten(l.d), pt = [], n = 26, dx = (x1 - x0) / n, dy = (y1 - y0) / n, rand = (2.2 * rem) / mass;
    for (let i = 1; i < n; i++) for (let j = 1; j < n; j++) { const x = x0 + i * dx, y = y0 + j * dy; if ([[0, 0], [rand, 0], [-rand, 0], [0, rand * 0.6], [0, -rand]].every(([a, b]) => stift.isPointInPath(p, x + a, y + b))) pt.push([x, y]); }
    const tw = (4.6 * voll) / mass, frei = pt.filter(([x, y]) => Math.abs(x - l.x) > tw || y > l.y + (4.5 * voll) / mass || y < l.y - (12 * voll) / mass), aus = [], weit = (5 * rem) / mass;
    while (aus.length < 7 && frei.length) { const best = frei.map((q) => [q, Math.min(...[[l.x, l.y], ...aus].map((a) => Math.hypot(a[0] - q[0], a[1] - q[1])))]).sort((a, b) => b[1] - a[1])[0]; if (best[1] < weit) break; aus.push(best[0]); }
    return aus.sort((a, b) => a[1] - b[1]);
  };
  const WEG = 'M352 196C392 214 430 268 446 318C462 368 492 404 540 402C612 398 640 352 668 304C684 266 660 238 642 232C628 262 652 300 690 330C716 362 668 410 600 416C540 424 470 424 432 402C384 372 392 300 372 262C360 236 340 214 352 196Z';
  let strecke = null; const RUNDE = 110000;
  function fahre(boot) {
    if (!boot || boot.getAnimations().length) return;
    if (!strecke) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', WEG); const L = p.getTotalLength(); strecke = Array.from({ length: 121 }, (_, i) => p.getPointAtLength((L * i) / 120)); }
    const ort = (q) => `translate(${q.x.toFixed(1)}px,${q.y.toFixed(1)}px)`; if (ruhig()) { boot.style.transform = ort(strecke[14]); return; } boot.style.transform = '';
    let sinn = 1; const bug = []; strecke.forEach((q, i) => { const n = strecke[(i + 1) % 121]; if (Math.abs(n.x - q.x) > 0.6) sinn = n.x > q.x ? 1 : -1; bug.push({ transform: `scaleX(${sinn})`, easing: 'steps(1, end)' }); });
    for (const [el, k] of [[boot, strecke.map((q) => ({ transform: ort(q) }))], [boot.querySelector('.bug'), bug]]) el.animate(k, { duration: RUNDE, iterations: Infinity }).currentTime = (UHR.jetzt + 9000) % RUNDE;
  }
  const html = (z, lage, k) => {
    const wellen = [[70, 250], [130, 320], [430, 175], [400, 280], [470, 380], [660, 330], [700, 300], [900, 200], [930, 340], [60, 120], [210, 380]], l = z.land && z.land !== '??' ? z.land : null, r = z.rem, da = l && beiLand(l).length, beet = l ? beete(l, r, k) : null;
    return `<div class="leben" style="${lage};--fest:${(r / k).toFixed(4)}" aria-hidden="true">${wellen.map(([x, y], i) => `<i class="woge" style="left:${x}px;top:${y - 6}px;--i:${i}"><svg viewBox="-1 -6 32 12"><path d="M0 0q5 -5 10 0t10 0t10 0"/></svg></i>`).join('')}
      <div class="boot"><div class="fest"><div class="bug"><div class="schaukel"><i class="mast">${PERSONEN.map((p) => fig(p.figur)).join('')}</i><svg class="tassenboot" viewBox="0 0 140 70"><path d="M112 14h10a16 16 0 0 1 0 32h-16" fill="none" stroke="#cfd6ee" stroke-width="10"/><path d="M6 6H116Q114 62 74 64H48Q8 62 6 6Z" fill="#fff"/><path d="M92 6H116Q114 62 74 64H62Q94 50 92 6Z" fill="#dfe4f5"/></svg></div><svg class="gischt" viewBox="0 0 150 20"><path d="M2 10q9 -9 18 0t18 0t18 0t18 0t18 0t18 0t18 0"/></svg></div></div></div>
      <div class="pflanzen" style="--g:${beet?.g ?? 1}" data-tun="nix:${l ?? ''}">${l ? beet.punkte.map(([x, y], i) => `<i style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--i:${i}"><b><u>${strauch(da)}</u></b></i>`).join('') : ''}</div>
      <i class="wolke" style="--y:36px;--s:1;--d:95s;--v:-30s">${WOLKE}</i><i class="wolke" style="--y:300px;--s:.8;--d:130s;--v:-88s">${WOLKE}</i></div>`;
  };

  // Der Reihe nach: Alle paar Sekunden meldet sich eine Tüte, nie zwei zugleich. Leere Tüten schlafen und schnarchen nur.
  let puls = 0, nr = 0;
  const hopse = (n, warte = 0) => { const i = n?.querySelector('.pack > i:not(.stapel)'); if (!i || ruhig()) return; const R = rem();
    if (n.classList.contains('leer')) { spiele(i, [{ transform: 'none' }, { transform: 'rotate(-5deg) scale(1.03,.95)', offset: 0.5 }, { transform: 'none' }], 1300, { delay: warte, easing: 'ease-in-out' }); const s = document.createElement('span'); s.className = 'schnarch'; s.textContent = 'z'; i.append(s); spiele(s, [{ transform: 'translate(0,0) scale(.4)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: `translate(${1.6 * R}px,${-4 * R}px) scale(1.1)`, opacity: 0 }], 1500, { delay: warte, fill: 'both' }); UHR.nach(1550 + warte, () => s.remove()); return; }
    spiele(i, [{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: 0.16 }, { transform: `translateY(${-2.4 * R}px) rotate(-7deg) scale(.96,1.06)`, offset: 0.42 }, { transform: 'scale(1.08,.9)', offset: 0.68 }, { transform: `translateY(${-0.5 * R}px)`, offset: 0.84 }, { transform: 'none' }], 760, { delay: warte }); };
  UHR.takt((dt) => {
    const z = window.APP?.z; if (z?.screen !== 'welt' || z.welt !== 'reise' || ruhig()) return; if ((puls += dt) < 3) return; puls = 0;
    if (document.documentElement.hasAttribute('data-gross')) return;
    const l = [...document.querySelectorAll(z.land ? '.nadel-b.an' : '.nadel-b:not(.treibt)')]; if (l.length) hopse(l[(nr = (nr + 4) % 97) % l.length]);
  });

  // Zähler: die alte Zahl bleibt stehen, bis das Land liegt, dann rollt die neue herein
  function rolle(el, alt, warte) {
    if (!el) return; const a = document.createElement('span'); a.className = 'altezahl'; a.setAttribute('aria-hidden', 'true'); a.textContent = alt; el.append(a); el.classList.add('rollt'); const m = el.querySelector('.zahl');
    spiele(m, [{ transform: 'translateY(90%)', opacity: 0 }, { transform: 'translateY(-14%) scale(1.25)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], 460, { delay: warte, fill: 'backwards' });
    spiele(a, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-90%)', opacity: 0 }], 200, { delay: warte, fill: 'both', easing: 'ease-in' }); UHR.nach(warte + 480, () => { a.remove(); el.classList.remove('rollt'); });
  }
  const zaehler = (warte) => rolle(document.querySelector('.stand b'), entdeckt().length - 1, warte);

  function insAlbum(buehne, k) {
    const s = buehne.querySelector(`.stick[data-k="${k}"]`); if (!s) return; s.classList.add('neuda'); s.scrollIntoView({ block: 'nearest' });
    if (ruhig()) { spiele(s, [{ opacity: 0 }, { opacity: 1 }], 300); return; }
    const R = rem(), T = 620, auf = T + 330, um = s.querySelector('.umriss'), pack = s.querySelector('.pack'), platz = document.createElement('i'); gross(2300);
    platz.className = 'platzhalter'; platz.innerHTML = `<svg viewBox="0 0 120 120"><path d="${WELT.laender[k].umriss}"/></svg>`; s.prepend(platz); // so sah der leere Platz bis eben aus
    spiele(platz, [{ transform: 'none' }, { transform: 'scale(1.06) rotate(2deg)', offset: 0.35 }, { transform: 'scale(1.02) rotate(-2deg)', offset: 0.7 }, { transform: 'none' }], T, { easing: 'ease-in-out' });
    spiele(um, [{ transform: `translate(${9 * R}px,${-26 * R}px) rotate(70deg) scale(2.6)`, opacity: 0 }, { transform: `translate(${6 * R}px,${-17 * R}px) rotate(42deg) scale(2.3)`, opacity: 1, offset: 0.35 }, { transform: 'rotate(-4deg) scale(.9)', opacity: 1, offset: 0.66 }, { transform: 'rotate(2deg) scale(1.06)', offset: 0.83, opacity: 1 }, { transform: 'none', opacity: 1 }], 500, { delay: T, fill: 'backwards', easing: 'ease-in' });
    spiele(pack, [{ transform: 'translateY(3rem) scale(0)' }, { transform: 'translateY(-1.6rem) scale(1.12)', offset: 0.55 }, { transform: 'scale(1.05,.92)', offset: 0.8 }, { transform: 'none' }], 480, { delay: auf + 130, fill: 'backwards' });
    spiele(s.querySelector('.neuschild'), [{ transform: 'scale(0) rotate(-40deg)' }, { transform: 'scale(1.25) rotate(8deg)', offset: 0.6 }, { transform: 'none' }], 380, { delay: auf + 420, fill: 'backwards' });
    // Der Schlag geht durch die Seite: Je näher, desto früher und kräftiger wackelt ein Nachbar
    const m = s.getBoundingClientRect(); for (const n of buehne.querySelectorAll('.stick')) if (n !== s) { const r = n.getBoundingClientRect(), d = Math.hypot(r.left - m.left, r.top - m.top) / R; if (d < 48) { const w = 5 * (1 - d / 60); spiele(n.querySelector('.umriss'), [{ transform: 'none' }, { transform: `translateY(${-w * 0.22 * R}px) rotate(${-w}deg)`, offset: 0.3 }, { transform: `rotate(${w * 0.6}deg)`, offset: 0.65 }, { transform: 'none' }], 420, { delay: auf + d * 5 }); } }
    UHR.nach(auf, () => { platz.remove(); bohnenplatzer(buehne, um, 13); }); zaehler(auf + 160); rolle(s.closest('.erdteil').querySelector('h2 small'), s.closest('.erdteil').querySelector('h2 small .zahl').textContent - 1, auf + 260);
  }

  function aufKarte(buehne, k) {
    const n = buehne.querySelector(`.nadel-b[data-k="${k}"]`), land = buehne.querySelector(`.kland[data-tun="land:${k}"]`); if (!n || !land) return; n.classList.add('neuda');
    const alt = land.cloneNode(); alt.setAttribute('class', 'kland offenplatz vorher'); alt.removeAttribute('data-tun'); land.after(alt); // eben war das Land noch leer
    if (ruhig()) { spiele(alt, [{ opacity: 1 }, { opacity: 0 }], 400, { fill: 'forwards' }); spiele(n, [{ opacity: 0 }, { opacity: 1 }], 400); UHR.nach(420, () => alt.remove()); return; }
    const R = rem(), i = n.querySelector('.pack > i:not(.stapel)'), T = 1250; gross(2100); const boot = buehne.querySelectorAll('.boot, .bug'), halte = (f) => boot.forEach((b) => b.getAnimations().forEach((a) => a[f]())); halte('pause'); UHR.nach(2100, () => halte('play'));
    i.insertAdjacentHTML('afterbegin', SCHIRM); const schirm = i.querySelector('.schirm');
    spiele(i, [{ transform: `translate(${-5 * R}px,${-62 * R}px) rotate(9deg)` }, { transform: `translate(${4 * R}px,${-40 * R}px) rotate(-10deg)`, offset: 0.3 }, { transform: `translate(${-3 * R}px,${-20 * R}px) rotate(8deg)`, offset: 0.62 }, { transform: `translate(${0.6 * R}px,${-4 * R}px) rotate(-3deg)`, offset: 0.9 }, { transform: 'none' }], T, { easing: 'linear' });
    spiele(schirm, [{ transform: 'none', opacity: 1 }, { transform: 'translate(3rem,1rem) rotate(24deg) scale(.9,.5)', opacity: 1, offset: 0.5 }, { transform: 'translate(8rem,-1rem) rotate(50deg) scale(.5,.2)', opacity: 0 }], 460, { delay: T, fill: 'forwards', easing: 'ease-in' });
    spiele(n.querySelector('.pack > b'), [{ transform: 'scale(0)' }, { transform: 'scale(1.15)', offset: 0.6 }, { transform: 'none' }], 340, { delay: T + 200, fill: 'backwards' });
    spiele(n.querySelector('.stiel'), [{ opacity: 0 }, { opacity: 1 }], 160, { delay: T, fill: 'backwards' }); spiele(alt, [{ opacity: 1 }, { opacity: 0 }], 260, { delay: T, fill: 'both' });
    const l = WELT.laender[k], leben = buehne.querySelector('.leben'), ring = document.createElement('i'); ring.className = 'rufring'; ring.style.cssText = `left:${l.x}px;top:${l.y}px`; leben.append(ring); spiele(ring, [{ transform: 'scale(.1)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0 }], 700, { delay: T, fill: 'both' });
    UHR.nach(T, () => { hopse(n); bohnenplatzer(buehne, i, 11); }); UHR.nach(T + 720, () => { alt.remove(); schirm.remove(); ring.remove(); }); zaehler(T + 120);
  }
  return { html, danach: (el, z) => { fahre(el.querySelector('.boot')); if (z.land !== z.warDran) { z.warDran = z.land; if (z.land) { puls = -0.5; hopse(el.querySelector('.nadel-b.an'), 780); } } },
    // Jedes neue Land feiert je einmal im Album und einmal auf der Karte, beim ersten Besuch dort
    feiere(buehne, z) { const k = z.frisch?.[z.welt]; if (!k || z.land) return; delete z.frisch[z.welt]; ({ album: insAlbum, reise: aufKarte })[z.welt](buehne, k); } };
})();
