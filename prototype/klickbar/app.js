// PROTOTYP. Zustand nur im Speicher, Neuladen setzt alles zurück.
{
  const $ = (s) => document.querySelector(s), buehne = $('#buehne'), dialog = $('#dialog'), leiste = $('#leiste'), u = new URLSearchParams(location.search), wurzel = document.documentElement;
  const ARTEN = ['berg', 'tafel', 'voll'], FARBEN = ['himbeer', 'karamell', 'pistazie'];
  const nimm = (k, l) => (l.includes(u.get(k)) ? u.get(k) : l[0]);
  const z = { screen: 'start', art: nimm('shot', ARTEN), welt: nimm('welt', Object.keys(WELTEN)), farbe: nimm('farbe', FARBEN), thema: u.get('theme') ?? 'auto', tempo: +(u.get('tempo') ?? 1), ruhig: u.has('ruhig') || matchMedia('(prefers-reduced-motion: reduce)').matches };
  let c = null, timer = 0, ruheT = 0, fertigT = 0, tipps = 0; // c = laufender Shot

  // Ändert nur, was sich wirklich geändert hat. Sonst starten bei jedem Tipp alle Animationen neu.
  function gleiche(alt, neu) {
    const a = [...alt.childNodes], n = [...neu.childNodes];
    n.forEach((k, i) => {
      const x = a[i];
      if (!x) return alt.append(k);
      if (x.nodeType !== k.nodeType || x.nodeName !== k.nodeName || x.dataset?.tun !== k.dataset?.tun) return x.replaceWith(k);
      if (x.nodeType === 3) { if (x.data !== k.data) x.data = k.data; return; }
      if (x.nodeName === 'svg') { if (x.classList.contains('graph') || x.getAttribute('class') !== k.getAttribute('class') || x.innerHTML !== k.innerHTML) x.replaceWith(k); return; }
      for (const { name } of [...x.attributes]) if (!k.hasAttribute(name) && name !== 'style') x.removeAttribute(name);
      for (const { name, value } of k.attributes) if (x.getAttribute(name) !== value) x.setAttribute(name, value);
      gleiche(x, k);
    });
    a.slice(n.length).forEach((x) => x.remove());
  }
  let zuletzt = '';
  function male() {
    SCREENS.danach = null; buehne.dataset.screen = z.screen; buehne.dataset.status = z.status ?? '';
    if (z.screen === 'shot') { c.gemalt = c.n = 0; c.tick = -1; buehne.innerHTML = (c.ansicht = z.schmal ? SHOT.handy : SHOT[z.art]).html(c) + (c.fertig ? fertigTafel(c) : ''); zeige(); }
    else if (zuletzt === z.screen) { const t = document.createElement('template'); t.innerHTML = SCREENS[z.screen](z); gleiche(buehne, t.content); } else buehne.innerHTML = SCREENS[z.screen](z);
    zuletzt = z.screen;
    SCREENS.danach?.(buehne);
    for (const s of buehne.querySelectorAll('.spur .graph[data-shot]')) { const x = SHOTS.find((q) => q.id === +s.dataset.shot); const r = rezept(x.p, x.g, x.bohne), g = graph({ w: 760, h: 420, vgl: x.v === r.beste ? null : kurve(vergleich(x.p, x.g)), ziel: version(r, x.v).ertrag, schrift: 22, teile: [4, 2.4, 2] }); g.zeig(kurve(x), 99, s, false); }
    zeigeLeiste();
  }
  function geh(screen, mehr = {}) {
    clearTimeout(timer); clearTimeout(fertigT); const neu = screen !== z.screen || (screen === 'start' && 'person' in mehr && mehr.person !== z.person); Object.assign(z, { meldung: '' }, mehr, { screen });
    const tu = () => { male(); if (neu) { buehne.scrollTop = 0; buehne.querySelector('h1')?.focus({ preventScroll: true }); } };
    if (neu && document.startViewTransition && !z.ruhig) document.startViewTransition(tu).ready.catch(() => {}); else tu(); // übersprungen ist kein Fehler
    wach();
  }
  function wach() { clearTimeout(ruheT); if (z.screen === 'start' && !z.person) ruheT = setTimeout(() => !dialog.open && geh('ruhe'), 60000); else if (z.screen === 'ergebnis' || (z.screen === 'start' && !z.status)) ruheT = setTimeout(() => TUN.geh('start'), 60000); }
  function frag(d, mehr = {}) { Object.assign(z, mehr); dialog.innerHTML = DIALOGE[d](z); if (!dialog.open) dialog.showModal(); }

  function lade() { // So lange dauert der Wechsel an der echten Maschine, laut Giang unter 3 s
    clearTimeout(timer); geh(z.screen === 'start' ? 'start' : 'bereit', { status: 'laedt', pech: false });
    timer = setTimeout(() => { person(z.person).letztes = z.getraenk; geh('bereit', { status: null, dran: z.person }); }, z.ruhig ? 700 : 1900);
  }
  function starte(t = 0, art) {
    const p = z.person ?? 'giang', g = z.getraenk ?? 'flat', r = rezept(p, g), v = dran(r), a = vergleich(p, g), id = SHOTS.length * 3 + 21;
    c = { p, g, v: v.nr, ziel: v.ertrag, figur: person(p).figur, vgl: a && kurve(a), k: simuliere(v.ertrag + (id % 3) * 0.6 - 0.3, [24, 31, 26, 33][SHOTS.length % 4], id, art), t, auf: false };
    geh('shot', { person: p, getraenk: g, dran: null });
  }
  function zeige() {
    const i = Math.min(c.k.w.length - 1, Math.floor(c.t * 10)), a = c.k.w[i], b = c.k.w[i + 1] ?? a, q = c.t * 10 - i, vi = c.vgl?.w[Math.min(c.vgl.w.length - 1, i)];
    const m = { t: c.t, g: a.g + (b.g - a.g) * q, f: a.f + (b.f - a.f) * q, vg: vi?.g ?? 0 };
    const el = buehne.firstElementChild; c.ansicht.zeig(el, c, m, buehne.clientHeight, buehne.clientWidth);
    if (c.tick !== i || !c.gemalt) { c.tick = i; for (const e of el.querySelectorAll('.g')) einmal(e, zahl(m.g)); for (const e of el.querySelectorAll('.t')) einmal(e, zahl(Math.floor(Math.min(m.t, c.k.dauer)), 0)); for (const e of el.querySelectorAll('.f')) einmal(e, zahl(m.f)); }
    const n = person(c.p).name;
    einmal(el.querySelector('.spruch'), c.fertig ? '' : z.schmal ? `${n}s ${getraenk(c.g).name} läuft` : m.g < 0.3 ? 'Gleich tropft’s …' : m.g > c.ziel * 0.85 ? 'Fast voll!' : m.vg && Math.abs(m.g - m.vg) > 1.5 ? (m.g > m.vg ? 'Schneller als dein Geist!' : 'Dein Geist ist schneller!') : `Läuft, ${n}!`);
  }
  // Speichert die Antwort. Kommt sie ein zweites Mal, geht es vom Stand vor dem Duell aus.
  function urteile(urteil) {
    const x = SHOTS.find((x) => x.id === z.shot), r = rezept(x.p, x.g, x.bohne), neu = version(r, x.v);
    if (z.davor) Object.assign(r, z.davor); else z.davor = { beste: r.beste, steht: r.steht, probieren: r.probieren };
    const alt = version(r, r.beste), sagtWas = z.regler.staerke || z.regler.geschmack, tipp = tippe(r, neu, urteil, z.regler, getraenk(x.g).milch);
    x.urteil = neu.urteil = urteil; r.probieren = null;
    if (urteil === 'besser') { r.beste = x.v; r.steht = !tipp; if (tipp) Object.assign(tipp, sagtWas ? { ertrag: neu.ertrag + tipp.ertrag - alt.ertrag, temp: neu.temp + tipp.temp - alt.temp } : { ertrag: neu.ertrag + neu.ertrag - alt.ertrag, temp: Math.min(94, neu.temp + neu.temp - alt.temp) }); }
    Object.assign(z, { ergebnis: { urteil, tipp }, person: x.p, getraenk: x.g });
  }
  // „Weiß nicht mehr“ und „Verunglückt“: kein Duell, die Version bleibt dran. Beim Kaffeeholen geht es direkt weiter.
  function ohneDuell(urteil, meldung) {
    const x = SHOTS.find((x) => x.id === z.shot), r = rezept(x.p, x.g, x.bohne);
    if (z.davor) Object.assign(r, z.davor); x.urteil = urteil; version(r, x.v).urteil = 'neu'; r.probieren = x.v;
    if (z.vorher) { Object.assign(z, { person: x.p, getraenk: x.g }); lade(); } else geh('start', { person: null, getraenk: null, status: null, pech: false, shot: null, meldung });
  }
  const warteFertig = () => { clearTimeout(fertigT); fertigT = setTimeout(() => TUN.shotfertig(), 10000 / z.tempo); };
  const gegnerVon = (x) => vergleich(x.p, x.g, x);
  const neueVersion = (r, t) => { const nr = r.versionen.length + 1; r.versionen.push(v(nr, t.ertrag, t.temp, t.was, 'neu', 'heute')); r.probieren = nr; r.steht = false; };
  const duell = (id, mehr) => geh('duell', { shot: +id, gegner: gegnerVon(SHOTS.find((x) => x.id === +id)), wahl: null, regler: { staerke: null, geschmack: null }, vorher: false, davor: null, ...mehr });
  const oeffne = (id, tausch) => { const alt = offeneBohne(); if (alt && tausch) alt.zustand = 'leer'; Object.assign(bohne(id), { zustand: 'offen', geoeffnet: '23.12.2026' }); BOHNEN.sort((a, b) => (b.id === id) - (a.id === id)); dialog.close(); male(); };
  const TUN = {
    geh: (s) => geh(s, s === 'duell' ? {} : s === 'start' ? { person: null, getraenk: null, status: null, pech: false, shot: null } : { shot: null, karte: null, version: null, nur: null, land: null, warLand: null }),
    person: (id) => (z.dran && z.dran !== id ? frag('uebernehmen', { will: id }) : geh('start', { person: id })),
    rezepte: () => { if (z.status !== 'laedt') geh('rezept', { version: null }); },
    uebernehmen: () => { dialog.close(); geh('start', { person: z.will, dran: null }); }, nix: () => {},
    getraenk: (g) => { if (z.status === 'laedt') return; z.getraenk = g; const o = offen(z.person, g); if (o) { male(); clearTimeout(timer); timer = setTimeout(() => duell(o.id, { vorher: true }), z.ruhig ? 0 : 550); } else lade(); },
    duell: (id) => duell(id, { person: SHOTS.find((x) => x.id === +id).p }),
    // Antwort sofort speichern, kurz die Krone fliegen lassen, dann weiter. Ein zweiter Tipp ändert sie noch.
    wahl: (w) => { z.wahl = w; urteile(w); male(); clearTimeout(timer); timer = setTimeout(() => geh('ergebnis'), z.ruhig ? 300 : w === 'besser' ? 1100 : 700); },
    vergessen: () => ohneDuell('vergessen', 'Macht nichts, kommt nochmal dran'), pech: () => ohneDuell('pech', 'Kann passieren, kommt nochmal dran'),
    kaputt: (id) => { SHOTS.find((x) => x.id === +id).urteil = 'pech'; male(); },
    probieren: () => { neueVersion(rezept(z.person, z.getraenk), z.ergebnis.tipp); if (z.vorher) lade(); else TUN.geh('start'); },
    solassen: () => (z.vorher ? lade() : TUN.geh('start')),
    reiter: (g) => { Object.assign(z, { getraenk: g, version: null }); male(); }, version: (n) => { z.version = z.version === +n ? null : +n; male(); },
    beste: (n) => { const r = rezept(z.person ?? 'giang', z.getraenk ?? person(z.person ?? 'giang').letztes); r.beste = +n; r.probieren = null; z.version = null; male(); },
    weiterprobieren: () => { const r = rezept(z.person ?? 'giang', z.getraenk ?? person(z.person ?? 'giang').letztes), b = version(r, r.beste); neueVersion(r, { ertrag: b.ertrag, temp: b.temp < 94 ? b.temp + 1 : b.temp - 1, was: b.temp < 94 ? '1 °C heißer' : '1 °C kühler' }); male(); },
    karte: (id) => { z.karte = id || null; for (const k of document.querySelectorAll('.karte')) { const an = !!id && !!k.querySelector(`[data-tun="karte:${id}"]`); k.classList.toggle('um', an); k.querySelector('.vorn').inert = an; k.querySelector('.hinten').inert = !an; } },
    bohnenwahl: () => frag('bohnenwahl'), oeffne: (id) => (offeneBohne() ? frag('zweite', { neueBohne: id }) : oeffne(id)), tausch: (id) => oeffne(id, true), dazu: (id) => oeffne(id),
    leer: (id) => { dialog.close(); bohne(id).zustand = 'leer'; z.karte = null; male(); }, nachgekauft: (id) => { dialog.close(); bohne(id).zustand = 'schrank'; z.karte = null; male(); },
    verlauf: (id) => geh('verlauf', { shot: +id }), nur: (p) => { Object.assign(z, { nur: p || null, shot: null }); male(); },
    figur: () => { z.person ??= 'giang'; frag('figur', { neuerGast: false }); }, gast: () => frag('figur', { neuerGast: true }),
    nimm: (k) => { if (z.neuerGast) { PERSONEN.push({ id: `gast${PERSONEN.length}`, name: KOERPER[k].name, figur: k, letztes: 'flat' }); z.person = null; } else person(z.person).figur = k; dialog.close(); male(); },
    zu: () => dialog.close(), kurven: () => { c.auf = !c.auf; male(); },
    stell: (k, d) => { c[k] = Math.round(c[k]) + +d; const e = document.createElement('div'); e.innerHTML = fertigTafel(c); buehne.querySelector('.stell').replaceWith(e.querySelector('.stell')); buehne.querySelector('.uhrband').replaceWith(e.querySelector('.uhrband')); warteFertig(); },
    shotfertig: () => { if (c?.fertig && z.screen === 'shot') fertig(); }, shotpech: () => fertig(true),
    land: (k) => { if (z.land && !k) z.warLand = z.land === '??' ? null : z.land; const auf = document.activeElement?.closest('#buehne, dialog'); Object.assign(z, { land: k || null, karte: null }); if (z.welt === 'album') { if (k) frag('land'); else dialog.close(); return; } male(); if (auf && k) buehne.querySelector('.fund h2')?.focus({ preventScroll: true }); },
    reiterwelt: (w) => { const da = z.screen === 'welt'; Object.assign(z, { welt: w, land: null, karte: null, warLand: null, blickKey: null }); if (da) { buehne.innerHTML = ''; buehne.scrollTop = 0; male(); buehne.querySelector('h1').focus({ preventScroll: true }); } else geh('welt'); },
    hin: (k) => { dialog.close(); if (z.screen !== 'welt') geh('welt', { welt: 'reise', land: null, karte: null }); setTimeout(() => TUN.land(k), z.ruhig ? 0 : 450); },
    schritt: (d) => { const o = orte(), i = o.indexOf(z.land); TUN.land(i < 0 ? o[d > 0 ? 0 : o.length - 1] : o[(i + +d + o.length) % o.length]); },
    flieg: (x) => { const b = z.blick, s = z.schub; s.x = Math.max(z.breite - 985 * b.k - b.x, Math.min(-15 * b.k - b.x, z.breite / 2 - x * b.k - b.x)); male(); },
    'p-waage': () => starte(),
    'p-thema': () => { z.thema = { auto: 'light', light: 'dark', dark: 'auto' }[z.thema]; zeigeLeiste(); }, 'p-tempo': () => { z.tempo = z.tempo === 1 ? 4 : 1; zeigeLeiste(); }, 'p-ruhig': () => { z.ruhig = !z.ruhig; zeigeLeiste(); },
  };
  function fertig(pech) {
    const r = rezept(c.p, c.g), erster = !vergleich(c.p, c.g), d = new Date(), x = { id: Math.max(...SHOTS.map((s) => s.id)) + 1, p: c.p, g: c.g, v: c.v, tag: 'Heute', uhr: `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, gramm: c.gramm, sek: c.sek, bohne: offeneBohne()?.id ?? 'nordlicht', kurve: c.k, urteil: pech ? 'pech' : c.v === r.beste ? (erster ? 'start' : 'wiederholt') : 'offen' };
    SHOTS.unshift(x); if (x.urteil === 'offen') { version(r, x.v).urteil = 'offen'; r.probieren = null; }
    if (pech) geh('bereit', { pech: true }); else TUN.geh('start');
  }

  // Stellt Giangs offenes Duell von gestern wieder her, egal was vorher geklickt wurde
  const frisch = () => { const o = SHOTS.find((x) => x.id === 2), r = rezept('giang', 'flat', 'nordlicht'); r.versionen.length = 4; for (let i = SHOTS.length; i--;) if (SHOTS[i].id > 9 && SHOTS[i].p === 'giang' && SHOTS[i].g === 'flat') SHOTS.splice(i, 1); Object.assign(r, { beste: 3, probieren: null, steht: false }); o.urteil = version(r, 4).urteil = 'offen'; duell(2, { person: 'giang', getraenk: 'flat', status: null }); };
  const SPRUNG = {
    'Springe zu …': () => {}, Start: () => TUN.geh('start'), 'Rezept ist aktiv': () => geh('bereit', { person: 'giang', getraenk: 'flat', status: null, pech: false }), 'Shot, 0 s': () => starte(0), 'Shot, 15 s': () => starte(15), 'Shot fertig': () => starte(24), Duell: frisch, 'Duell gewonnen': () => { frisch(); z.wahl = 'besser'; urteile('besser'); geh('ergebnis'); }, 'Duell verloren': () => { frisch(); z.wahl = 'schlechter'; urteile('schlechter'); geh('ergebnis'); },
    'Shot verunglückt': () => geh('bereit', { person: 'giang', getraenk: 'flat', status: null, pech: true }), 'Rezept mit Versionen': () => geh('rezept', { person: 'giang', getraenk: 'flat', version: null }), Bohnenkatalog: () => geh('katalog', { karte: null }), Weltkarte: () => TUN.geh('welt'), 'Welt: mehrere Bohnen': () => { TUN.geh('welt'); TUN.land('ET'); }, 'Welt: Mischung': () => { TUN.geh('welt'); TUN.land('BR'); }, 'Welt: noch keine Bohne': () => { TUN.geh('welt'); if (z.welt !== 'album') TUN.land('PE'); }, 'Welt: ohne Herkunft': () => { TUN.geh('welt'); TUN.land('??'); }, Verlauf: () => geh('verlauf', { shot: null, nur: null }), 'Tablet ruht': () => geh('ruhe'),
  };
  $('#p-sprung').innerHTML = Object.keys(SPRUNG).map((k) => `<option>${k}</option>`).join('');
  $('#p-sprung').onchange = (e) => { clearTimeout(timer); z.status = null; tipps = 0; dialog.close(); SPRUNG[e.target.value](); e.target.selectedIndex = 0; };
  function zeigeLeiste() {
    wurzel.dataset.farbe = z.farbe; wurzel.toggleAttribute('data-ruhig', z.ruhig); wurzel.style.setProperty('--tempo', z.tempo); if (z.thema === 'auto') delete wurzel.dataset.theme; else wurzel.dataset.theme = z.thema;
    $('#p-tipps').textContent = `Tipps: ${tipps}`; const q = (t) => leiste.querySelector(`[data-tun=${t}]`);
    q('p-thema').textContent = { auto: 'Wie System', light: 'Hell', dark: 'Dunkel' }[z.thema]; q('p-tempo').textContent = `Tempo ${z.tempo}×`; q('p-ruhig').textContent = z.ruhig ? 'Animation aus' : 'Animation an'; q('p-waage').hidden = z.screen !== 'bereit';
    const n = new URLSearchParams(location.search); n.set('shot', z.art); n.set('welt', z.welt); n.set('farbe', z.farbe); n.set('theme', z.thema); try { history.replaceState(null, '', `?${n}`); } catch { /* file:// */ }
  }
  addEventListener('click', (e) => { const b = e.target.closest('[data-tun]'); if (!b) return; const [t, ...a] = b.dataset.tun.split(':'); if (!leiste.contains(b) && t !== 'nix' && z.screen !== 'ruhe') { if (z.screen === 'start' && !z.person && !dialog.open) tipps = 0; tipps++; zeigeLeiste(); } TUN[t](...a); });
  // Auch ein Tipp auf die Mitte zählt als „passt so“, deshalb zusätzlich click
  for (const art of ['input', 'click']) addEventListener(art, (e) => { const k = e.target.dataset?.regler; if (!k || z.regler[k] === +e.target.value) return; z.regler[k] = +e.target.value; e.target.style.setProperty('--w', e.target.value); urteile(z.wahl); male(); });
  addEventListener('keydown', (e) => { if (e.target.matches('input,select')) return; if (e.key === 'h') { leiste.hidden = !leiste.hidden; passe(); } });
  // Ziehen an Karte und Globus. Unter 8 Pixeln bleibt es ein Tipp.
  { let q = null, gezogen = false;
    addEventListener('pointerdown', (e) => { gezogen = false; const a = e.target.closest?.('[data-zieh]'); if (a) q = { a, art: a.dataset.zieh, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, vx: 0, vy: 0, s: { ...z.schub } }; });
    addEventListener('pointermove', (e) => { if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; if (!gezogen && Math.hypot(dx, dy) < 8) return; gezogen = true; q.vx = e.clientX - q.lx; q.vy = e.clientY - q.ly; q.lx = e.clientX; q.ly = e.clientY;
      if (q.art === 'globus') return GLOBUS.zieh(q.vx, q.vy);
      const b = z.blick, kl = (v, a, c) => Math.max(Math.min(a, c), Math.min(Math.max(a, c), v)); z.schub = { x: kl(q.s.x + dx, z.breite - 985 * b.k - b.x, -15 * b.k - b.x), y: kl(q.s.y + dy, z.hoehe - 460 * b.k - b.y, 30 * b.k - b.y) }; const s = q.a.querySelector('.schiebe'); s.classList.add('sofort'); s.style.transform = `translate(${z.schub.x}px,${z.schub.y}px)`; });
    const los = () => { if (q && gezogen) { if (q.art === 'globus') GLOBUS.los(q.vx, q.vy); else q.a.querySelector('.schiebe').classList.remove('sofort'); } q = null; }; addEventListener('pointerup', los); addEventListener('pointercancel', los);
    addEventListener('click', (e) => { if (gezogen) { e.stopPropagation(); gezogen = false; } }, true); }
  dialog.addEventListener('close', () => { if (z.welt === 'album') z.land = null; });
  // Die Augen folgen Finger und Maus
  addEventListener('pointermove', (e) => { wach(); if (z.ruhig || z.screen === 'shot') return; for (const f of buehne.querySelectorAll('.leute .fig, .held .fig, .richter .fig')) { const b = f.getBoundingClientRect(), x = e.clientX - b.left - b.width / 2, y = e.clientY - b.top - b.height * 0.48, d = Math.hypot(x, y) || 1, w = Math.min(7, d / 18); f.style.setProperty('--bx', `${(x / d) * w}px`); f.style.setProperty('--by', `${(y / d) * w}px`); } }, { passive: true });
  // 1rem = 10 px auf einem Tablet mit 1280 × 800, auf dem Handy bei 390 px Breite
  function passe() { const h = innerHeight - (leiste.hidden ? 0 : leiste.offsetHeight), w = innerWidth, schmal = w < 700; wurzel.style.setProperty('--h', `${h}px`); const rem = schmal ? w / 39 : Math.min(w / 128, h / 76); wurzel.style.fontSize = `${rem}px`; Object.assign(z, { breite: w, hoehe: h, rem }); wurzel.toggleAttribute('data-schmal', schmal); if (z.schmal !== schmal) { z.schmal = schmal; male(); } else if (z.screen === 'shot' || z.screen === 'welt') male(); }
  addEventListener('resize', passe);
  let davor = performance.now();
  requestAnimationFrame(function takt(jetzt) {
    const dt = Math.min(0.1, (jetzt - davor) / 1000); davor = jetzt;
    if (z.screen === 'shot' && c && !c.fertig && buehne.dataset.screen === 'shot') {
      if (!u.has('pause')) c.t = Math.min(c.k.ende, c.t + dt * z.tempo);
      zeige();
      if (c.t >= c.k.ende) { Object.assign(c, { fertig: true, gramm: c.k.w.at(-1).g, sek: Math.floor(c.k.dauer) }); male(); warteFertig(); }
    }
    requestAnimationFrame(takt);
  });
  passe();
  const s = Object.keys(SPRUNG).find((k) => k === u.get('zu')); if (s) { SPRUNG[s](); if (u.has('t') && c) { c.t = +u.get('t'); male(); } }
}
