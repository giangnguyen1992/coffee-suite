// PROTOTYP. Zustand nur im Speicher, Neuladen setzt alles zurück.
{
  const $ = (s) => document.querySelector(s), buehne = $('#buehne'), dialog = $('#dialog'), leiste = $('#leiste'), u = new URLSearchParams(location.search), wurzel = document.documentElement;
  const FARBEN = ['himbeer', 'karamell', 'pistazie'];
  const nimm = (k, l) => (l.includes(u.get(k)) ? u.get(k) : l[0]);
  const z = { screen: 'start', fassung: nimm('shot', ['surf', 'giess']), krone: nimm('krone', ['wurf', 'kopf']), ankunft: nimm('ankunft', ['wurf', 'tuete', 'bohnzo']), probe: 'bohne', stimmung: 'wartet', welt: nimm('welt', Object.keys(WELTEN)), zform: nimm('zeugnis', Object.keys(ZFORM)), gzahl: +(u.get('zahl') ?? 0), farbe: nimm('farbe', FARBEN), thema: u.get('theme') ?? 'auto', ruhig: u.has('ruhig') || matchMedia('(prefers-reduced-motion: reduce)').matches };
  UHR.tempo = +(u.get('tempo') ?? 1); UHR.halt = u.has('pause');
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
    const vor = merke(buehne), von = zuletzt; SCREENS.danach = null; buehne.dataset.screen = z.screen; buehne.dataset.status = z.status ?? '';
    if (z.screen === 'shot') { Object.assign(c, { gemalt: 0, tick: -1, teil: {}, stift: null, crema: null, zg: null, zt: null, zf: null, zs: null, blick: null, ruhig: z.ruhig, fassung: z.fassung }); buehne.innerHTML = (z.schmal ? SHOT.handy : SHOT.berg).html(c) + (c.fertig ? fertigTafel(c) : ''); zeige(); }
    else if (zuletzt === z.screen) { const t = document.createElement('template'); t.innerHTML = SCREENS[z.screen](z); gleiche(buehne, t.content); } else {
      // Beim Einschlafen bleibt das alte Bild kurz stehen, bis die Nacht darüberliegt
      const alt = z.screen === 'ruhe' && von && !z.ruhig ? document.createElement('div') : null; if (alt) { alt.className = 'abend'; alt.inert = true; alt.append(...buehne.childNodes); for (const e of alt.querySelectorAll('[data-gleit]')) e.removeAttribute('data-gleit'); }
      buehne.innerHTML = SCREENS[z.screen](z); if (alt) { buehne.querySelector('.ruhe').prepend(alt); UHR.nach(1600, () => alt.remove()); }
    }
    zuletzt = z.screen; if (z.screen === 'live') LIVE.danach();
    SCREENS.danach?.(buehne);
    for (const s of buehne.querySelectorAll('.spur .graph[data-shot]')) { const x = SHOTS.find((q) => q.id === +s.dataset.shot); const r = rezept(x.p, x.g, x.bohne), g = graph({ w: 760, h: 420, vgl: x.v === r.beste ? null : kurve(vergleich(x.p, x.g)), ziel: version(r, x.v).ertrag, schrift: 22, teile: [4, 2.4, 2] }); g.zeig(kurve(x), 99, s, false); }
    bewege(buehne, vor, { krone: z.krone, auftauchen: z.screen === 'start' && !z.person, abtauchen: von === 'start' && z.screen === 'start', dauer: z.screen === 'ruhe' ? 1100 : 460 }); if (z.screen === 'welt') LEBEN.feiere(buehne, z); GESCHMACK.feiere(buehne, z);
    zeigeLeiste();
  }
  function geh(screen, mehr = {}) {
    UHR.weg(timer); UHR.weg(fertigT); ankunft?.(); const neu = screen !== z.screen || (screen === 'start' && 'person' in mehr && mehr.person !== z.person); Object.assign(z, { meldung: '' }, mehr, { screen });
    male(); if (neu) { buehne.scrollTop = 0; buehne.querySelector('h1')?.focus({ preventScroll: true }); }
    wach();
  }
  // Nach 3 Minuten ohne Tipp ruht das Tablet, aber nie beim Shot und nie, solange ein Rezept aktiv ist (Giang, #24)
  function wach() {
    UHR.weg(ruheT); if (['shot', 'bereit', 'ruhe', 'live', 'stimmungen'].includes(z.screen) || z.status === 'laedt') return;
    const zurueck = z.screen === 'ergebnis' || z.screen === 'zeugnisfertig' || (z.screen === 'start' && z.person);
    ruheT = UHR.nach(zurueck ? 60000 : 180000, () => { if (dialog.open) dialog.close(); if (zurueck) TUN.geh('start'); else geh('ruhe', { person: null, getraenk: null, status: null }); });
  }
  function frag(d, mehr = {}) { Object.assign(z, mehr); dialog.innerHTML = DIALOGE[d](z); if (!dialog.open) dialog.showModal(); }

  function lade() { // So lange dauert der Wechsel an der echten Maschine, laut Giang unter 3 s
    UHR.weg(timer); geh(z.screen === 'start' ? 'start' : 'bereit', { status: 'laedt', pech: false });
    timer = UHR.nach(z.ruhig ? 700 : 1900, () => { person(z.person).letztes = z.getraenk; geh('bereit', { status: null, dran: z.person }); });
  }
  function starte(t = 0, art) {
    const p = z.person ?? 'giang', g = z.getraenk ?? 'flat', r = rezept(p, g), v = dran(r), a = vergleich(p, g), id = SHOTS.length * 3 + 21;
    c = { p, g, v: v.nr, ziel: v.ertrag, figur: person(p).figur, vgl: a && kurve(a), k: simuliere(v.ertrag + (id % 3) * 0.6 - 0.3, [24, 31, 26, 33][SHOTS.length % 4], id, art), reihe: messreihe() };
    c.waage = waage(c.k.w, t); c.waage.tick(0, c.reihe.melde); c.lauf = nachlauf(c.reihe, t);
    geh('shot', { person: p, getraenk: g, dran: null });
  }
  const zeige = () => zeigeShot(buehne, c, buehne.clientHeight, buehne.clientWidth, z.rem, UHR.jetzt / 1000, z.schmal);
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
  const warteFertig = () => { UHR.weg(fertigT); fertigT = UHR.nach(10000, () => TUN.shotfertig()); };
  const gegnerVon = (x) => vergleich(x.p, x.g, x);
  const neueVersion = (r, t) => { const nr = r.versionen.length + 1; r.versionen.push(v(nr, t.ertrag, t.temp, t.was, 'neu', 'heute')); r.probieren = nr; r.steht = false; };
  const duell = (id, mehr) => geh('duell', { shot: +id, gegner: gegnerVon(SHOTS.find((x) => x.id === +id)), wahl: null, regler: { staerke: null, geschmack: null }, vorher: false, davor: null, ...mehr });
  const oeffne = (id, tausch) => { const alt = offeneBohne(); if (alt && tausch) { alt.zustand = 'leer'; UHR.nach(0, () => leerGemeldet(alt.id)); } Object.assign(bohne(id), { zustand: 'offen', geoeffnet: '23.12.2026' }); BOHNEN.sort((a, b) => (b.id === id) - (a.id === id)); dialog.close(); male(); };
  // Wird eine Tüte leer, folgt das Zeugnis. Gab es schon eins für diese Packung, fragt die App nur noch „Bleibt’s dabei?“
  const leerGemeldet = (id) => { const wer = PERSONEN.filter((p) => SHOTS.some((x) => x.p === p.id && x.bohne === id && x.urteil !== 'pech')).map((p) => p.id); if (wer.length) GESCHMACK.oeffne(id, wer, { art: wer.every((p) => fertigZ(eintrag(p, id))) ? 'bleibt' : 'neu' }); else male(); };
  const TUN = {
    geh: (s) => geh(s, s === 'duell' ? {} : s === 'start' ? { person: null, getraenk: null, status: null, pech: false, shot: null } : { shot: null, karte: null, version: null, nur: null, land: null, warLand: null }),
    person: (id) => (z.dran && z.dran !== id ? frag('uebernehmen', { will: id }) : geh('start', { person: id })),
    rezepte: () => { if (z.status !== 'laedt') geh('rezept', { version: null }); },
    uebernehmen: () => { dialog.close(); geh('start', { person: z.will, dran: null }); }, nix: () => {},
    getraenk: (g) => { if (z.status === 'laedt') return; z.getraenk = g; const o = offen(z.person, g); if (o) { male(); UHR.weg(timer); timer = UHR.nach(z.ruhig ? 0 : 450, () => duell(o.id, { vorher: true })); } else lade(); },
    duell: (id) => duell(id, { person: SHOTS.find((x) => x.id === +id).p }),
    // Antwort sofort speichern, kurz die Krone fliegen lassen, dann weiter. Ein zweiter Tipp ändert sie noch.
    wahl: (w) => { z.wahl = w; urteile(w); male(); UHR.weg(timer); timer = UHR.nach(w === 'besser' && !z.ruhig ? 1450 : 900, () => geh('ergebnis')); },
    vergessen: () => ohneDuell('vergessen', 'Macht nichts, kommt nochmal dran'), pech: () => ohneDuell('pech', 'Kann passieren, kommt nochmal dran'),
    kaputt: (id) => { SHOTS.find((x) => x.id === +id).urteil = 'pech'; male(); },
    probieren: () => { neueVersion(rezept(z.person, z.getraenk), z.ergebnis.tipp); if (z.vorher) lade(); else TUN.geh('start'); },
    solassen: () => (z.vorher ? lade() : TUN.geh('start')),
    reiter: (g) => { Object.assign(z, { getraenk: g, version: null }); male(); }, version: (n) => { z.version = z.version === +n ? null : +n; male(); },
    beste: (n) => { const r = rezept(z.person ?? 'giang', z.getraenk ?? person(z.person ?? 'giang').letztes); r.beste = +n; r.probieren = null; z.version = null; male(); },
    weiterprobieren: () => { const r = rezept(z.person ?? 'giang', z.getraenk ?? person(z.person ?? 'giang').letztes), b = version(r, r.beste); neueVersion(r, { ertrag: b.ertrag, temp: b.temp < 94 ? b.temp + 1 : b.temp - 1, was: b.temp < 94 ? '1 °C heißer' : '1 °C kühler' }); male(); },
    karte: (id) => { ankunft?.(); if (!z.ruhig) spiele(document.querySelector(id ? `.karte:has([data-tun="karte:${id}"])` : '.karte.um'), [{ transform: 'none' }, { transform: 'scale(1.07)', offset: 0.4 }, { transform: 'none' }], 560); z.karte = id || null; for (const k of document.querySelectorAll('.karte')) { const an = !!id && !!k.querySelector(`[data-tun="karte:${id}"]`); k.classList.toggle('um', an); k.querySelector('.vorn').inert = an; k.querySelector('.hinten').inert = !an; } },
    bohnenwahl: () => frag('bohnenwahl'), oeffne: (id) => (offeneBohne() ? frag('zweite', { neueBohne: id }) : oeffne(id)), tausch: (id) => oeffne(id, true), dazu: (id) => oeffne(id),
    leer: (id) => { dialog.close(); bohne(id).zustand = 'leer'; z.karte = null; leerGemeldet(id); }, nachgekauft: (id) => { dialog.close(); PACKUNG[id] = packungNr(id) + 1; bohne(id).zustand = 'schrank'; z.karte = null; male(); },
    verlauf: (id) => geh('verlauf', { shot: +id }), nur: (p) => { Object.assign(z, { nur: p || null, shot: null }); male(); },
    figur: () => { z.person ??= 'giang'; frag('figur'); },
    nimm: (k) => { person(z.person).figur = k; dialog.close(); male(); },
    zu: () => dialog.close(), stimmung: (s) => { z.stimmung = s; male(); }, probefigur: () => { const k = Object.keys(KOERPER); z.probe = k[(k.indexOf(z.probe) + 1) % k.length]; male(); }, live: (k) => LIVE.schalte(k),
    stell: (k, d) => { c[k] = Math.round(c[k]) + +d; const e = document.createElement('div'); e.innerHTML = fertigTafel(c); buehne.querySelector('.stell').replaceWith(e.querySelector('.stell')); buehne.querySelector('.uhrband').replaceWith(e.querySelector('.uhrband')); warteFertig(); },
    shotfertig: () => { if (c?.fertig && z.screen === 'shot') fertig(); }, shotpech: () => fertig(true),
    land: (k) => { if (z.land && !k) z.warLand = z.land === '??' ? null : z.land; const auf = document.activeElement?.closest('#buehne, dialog'); Object.assign(z, { land: k || null, karte: null }); if (z.welt === 'album') { if (k) frag('land'); else dialog.close(); return; } male(); if (auf && k) buehne.querySelector('.fund h2')?.focus({ preventScroll: true }); },
    reiterwelt: (w) => { const da = z.screen === 'welt'; Object.assign(z, { welt: w, land: null, karte: null, warLand: null, blickKey: null }); if (da) { buehne.innerHTML = ''; buehne.scrollTop = 0; male(); buehne.querySelector('h1').focus({ preventScroll: true }); } else geh('welt'); },
    hin: (k) => { dialog.close(); if (z.screen !== 'welt') geh('welt', { welt: 'reise', land: null, karte: null }); UHR.nach(z.ruhig ? 0 : 450, () => TUN.land(k)); },
    schritt: (d) => { const o = orte(), i = o.indexOf(z.land); TUN.land(i < 0 ? o[d > 0 ? 0 : o.length - 1] : o[(i + +d + o.length) % o.length]); },
    flieg: (x) => { const b = z.blick, s = z.schub; s.x = Math.max(z.breite - 985 * b.k - b.x, Math.min(-15 * b.k - b.x, z.breite / 2 - x * b.k - b.x)); male(); },
    'p-waage': () => starte(),
    'p-thema': () => { z.thema = { auto: 'light', light: 'dark', dark: 'auto' }[z.thema]; zeigeLeiste(); }, 'p-tempo': () => { UHR.tempo = { 1: 4, 4: 0.25 }[UHR.tempo] ?? 1; zeigeLeiste(); }, 'p-ruhig': () => { z.ruhig = !z.ruhig; zeigeLeiste(); },
  };
  function fertig(pech) {
    const r = rezept(c.p, c.g), erster = !vergleich(c.p, c.g), d = new Date(), x = { id: Math.max(...SHOTS.map((s) => s.id)) + 1, p: c.p, g: c.g, v: c.v, tag: 'Heute', uhr: `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, gramm: c.gramm, sek: c.sek, bohne: offeneBohne()?.id ?? 'nordlicht', kurve: { w: c.reihe.werte, dauer: c.k.dauer, ende: c.k.ende }, urteil: pech ? 'pech' : c.v === r.beste ? (erster ? 'start' : 'wiederholt') : 'offen' };
    SHOTS.unshift(x); if (x.urteil === 'offen') { version(r, x.v).urteil = 'offen'; r.probieren = null; }
    if (pech) geh('bereit', { pech: true }); else TUN.geh('start');
  }

  // Stellt Giangs offenes Duell von gestern wieder her, egal was vorher geklickt wurde
  const frisch = () => { const o = SHOTS.find((x) => x.id === 2), r = rezept('giang', 'flat', 'nordlicht'); r.versionen.length = 4; for (let i = SHOTS.length; i--;) if (SHOTS[i].id > 9 && SHOTS[i].p === 'giang' && SHOTS[i].g === 'flat') SHOTS.splice(i, 1); Object.assign(r, { beste: 3, probieren: null, steht: false }); o.urteil = version(r, 4).urteil = 'offen'; duell(2, { person: 'giang', getraenk: 'flat', status: null }); };
  const link = () => { if (!bohne(NEUE.id)) { BOHNEN.push({ ...NEUE }); z.frisch = Object.fromEntries(['album', 'reise'].map((w) => [w, NEUE.laender[0]])); } geh('neu', { neueBohne: NEUE.id, karte: null }); kommAn(buehne, z.ankunft); };
  // Erster Aufruf: Bohnzo kommt erst nach 0,5 s, die Bühne ist da, sobald die Daten da sind
  const kaltstart = (ms) => { buehne.innerHTML = ''; zuletzt = ''; document.querySelector('.laden')?.remove(); document.body.insertAdjacentHTML('beforeend', ladeschirm()); const d = document.querySelector('.laden'); UHR.nach(ms, () => { d.classList.add('fertig'); TUN.geh('start'); UHR.nach(480, () => d.remove()); }); };
  const SPRUNG = {
    'Springe zu …': () => {}, Start: () => TUN.geh('start'), 'Rezept ist aktiv': () => geh('bereit', { person: 'giang', getraenk: 'flat', status: null, pech: false }), 'Shot, 0 s': () => starte(0), 'Shot, 15 s': () => starte(15), 'Shot fertig': () => starte(24), Duell: frisch, 'Duell gewonnen': () => { frisch(); z.wahl = 'besser'; urteile('besser'); geh('ergebnis'); }, 'Duell verloren': () => { frisch(); z.wahl = 'schlechter'; urteile('schlechter'); geh('ergebnis'); },
    'Shot verunglückt': () => geh('bereit', { person: 'giang', getraenk: 'flat', status: null, pech: true }), 'Rezept mit Versionen': () => geh('rezept', { person: 'giang', getraenk: 'flat', version: null }), Bohnenkatalog: () => geh('katalog', { karte: null }), Weltkarte: () => TUN.geh('welt'), 'Welt: mehrere Bohnen': () => { TUN.geh('welt'); TUN.land('ET'); }, 'Welt: Mischung': () => { TUN.geh('welt'); TUN.land('BR'); }, 'Welt: noch keine Bohne': () => { TUN.geh('welt'); if (z.welt !== 'album') TUN.land('PE'); }, 'Welt: ohne Herkunft': () => { TUN.geh('welt'); TUN.land('??'); }, Verlauf: () => geh('verlauf', { shot: null, nur: null }), 'Tablet ruht': () => geh('ruhe'), 'Link von Claude': link, 'Bohnzo lädt': () => kaltstart(3600), 'Neues Land im Album': () => { link(); TUN.reiterwelt('album'); }, 'Neues Land auf der Karte': () => { link(); TUN.reiterwelt('reise'); }, 'Seite fehlt': () => geh('fehler', { fehler: '404' }), 'Server weg': () => geh('fehler', { fehler: 'server' }), Stimmungen: () => geh('stimmungen'), 'Live-Daten': () => { LIVE.beginne(z); zuletzt = ''; geh('live'); },
  };
  Object.assign(TUN, GESCHMACK.tun({ z, geh, male, leiste: zeigeLeiste, zaehl: () => { tipps++; zeigeLeiste(); } })); Object.assign(SPRUNG, GESCHMACK.sprung({ z, geh }));
  $('#p-sprung').innerHTML = Object.keys(SPRUNG).map((k) => `<option>${k}</option>`).join('');
  $('#p-sprung').onchange = (e) => { UHR.weg(timer); z.status = null; tipps = 0; dialog.close(); SPRUNG[e.target.value](); e.target.selectedIndex = 0; };
  function zeigeLeiste() {
    wurzel.dataset.farbe = z.farbe; wurzel.toggleAttribute('data-ruhig', z.ruhig); if (z.thema === 'auto') delete wurzel.dataset.theme; else wurzel.dataset.theme = z.thema;
    $('#p-tipps').textContent = `Tipps: ${tipps}`; const q = (t) => leiste.querySelector(`[data-tun=${t}]`);
    q('p-thema').textContent = { auto: 'Wie System', light: 'Hell', dark: 'Dunkel' }[z.thema]; q('p-tempo').textContent = `Tempo ${zahl(UHR.tempo, UHR.tempo % 1 ? 2 : 0)}×`; q('p-ruhig').textContent = z.ruhig ? 'Animation aus' : 'Animation an'; q('p-waage').hidden = z.screen !== 'bereit'; $('#p-form').textContent = ZFORM[z.zform]; for (const e of [leiste.querySelector('[data-tun="p-zform:-1"]'), $('#p-form'), leiste.querySelector('[data-tun="p-zform:1"]')]) e.hidden = z.screen !== 'zeugnis'; q('p-zahl').hidden = z.screen !== 'geschmack'; q('p-zahl').textContent = z.gzahl ? `${z.gzahl} Bohnen` : 'Echte Bohnen';
    const n = new URLSearchParams(location.search); n.set('shot', z.fassung); n.set('krone', z.krone); n.set('ankunft', z.ankunft); n.set('welt', z.welt); n.set('zeugnis', z.zform); n.set('farbe', z.farbe); n.set('theme', z.thema); try { history.replaceState(null, '', `?${n}`); } catch { /* file:// */ }
  }
  addEventListener('click', (e) => { const b = e.target.closest('[data-tun]'); if (!b) return; const [t, ...a] = b.dataset.tun.split(':'); if (!leiste.contains(b) && t !== 'nix' && z.screen !== 'ruhe') { if (z.screen === 'start' && !z.person && !dialog.open) tipps = 0; tipps++; zeigeLeiste(); } TUN[t](...a); });
  // Auch ein Tipp auf die Mitte zählt als „passt so“, deshalb zusätzlich click
  for (const art of ['input', 'click']) addEventListener(art, (e) => { const k = e.target.dataset?.regler; if (!k || z.regler[k] === +e.target.value) return; z.regler[k] = +e.target.value; e.target.style.setProperty('--w', e.target.value); urteile(z.wahl); male(); });
  addEventListener('keydown', (e) => { if (e.target.matches('input,select')) return; if (z.screen === 'zeugnis' && !e.target.closest('[data-zfig]') && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) TUN['p-zform'](e.key === 'ArrowLeft' ? -1 : 1); if (e.key === 'h') { leiste.hidden = !leiste.hidden; passe(); } });
  // Ziehen an Karte und Globus. Unter 8 Pixeln bleibt es ein Tipp.
  { let q = null, gezogen = false;
    addEventListener('pointerdown', (e) => { gezogen = false; const a = e.target.closest?.('[data-zieh]'); if (a) q = { a, art: a.dataset.zieh, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, vx: 0, vy: 0, s: { ...z.schub } }; });
    addEventListener('pointermove', (e) => { if (!q) return; const dx = e.clientX - q.x, dy = e.clientY - q.y; if (!gezogen && Math.hypot(dx, dy) < 8) return; gezogen = true; q.vx = e.clientX - q.lx; q.vy = e.clientY - q.ly; q.lx = e.clientX; q.ly = e.clientY;
      if (q.art === 'globus') return GLOBUS.zieh(q.vx, q.vy);
      const b = z.blick, kl = (v, a, c) => Math.max(Math.min(a, c), Math.min(Math.max(a, c), v)); z.schub = { x: kl(q.s.x + dx, z.breite - 985 * b.k - b.x, -15 * b.k - b.x), y: kl(q.s.y + dy, z.hoehe - 460 * b.k - b.y, 30 * b.k - b.y) }; const s = q.a.querySelector('.schiebe'); s.classList.add('sofort'); s.style.transform = `translate(${z.schub.x}px,${z.schub.y}px)`; });
    const los = () => { if (q && gezogen) { if (q.art === 'globus') GLOBUS.los(q.vx, q.vy); else q.a.querySelector('.schiebe').classList.remove('sofort'); } q = null; }; addEventListener('pointerup', los); addEventListener('pointercancel', los);
    addEventListener('click', (e) => { if (gezogen) { e.stopPropagation(); gezogen = false; } }, true); }
  dialog.addEventListener('close', () => { if (z.welt === 'album') z.land = null; });
  // Die Augen folgen Finger und Maus, höchstens einmal pro Bild
  { let zeiger = null; const schau = () => { const e = zeiger; zeiger = null; for (const f of buehne.querySelectorAll('.leute .fig, .held .fig, .richter .fig, .probe .fig')) { const b = f.getBoundingClientRect(), x = e.x - b.left - b.width / 2, y = e.y - b.top - b.height * 0.48, d = Math.hypot(x, y) || 1, w = Math.min(7, d / 18); f.style.setProperty('--bx', `${(x / d) * w}px`); f.style.setProperty('--by', `${(y / d) * w}px`); } };
    addEventListener('pointermove', (e) => { wach(); if (z.ruhig || z.screen === 'shot') return; if (!zeiger) requestAnimationFrame(schau); zeiger = { x: e.clientX, y: e.clientY }; }, { passive: true }); addEventListener('keydown', wach); }
  // 1rem = 10 px auf einem Tablet mit 1280 × 800, auf dem Handy bei 390 px Breite
  function passe() { const h = innerHeight - (leiste.hidden ? 0 : leiste.offsetHeight), w = innerWidth, schmal = w < 700; wurzel.style.setProperty('--h', `${h}px`); const rem = schmal ? w / 39 : Math.min(w / 128, h / 76); wurzel.style.fontSize = `${rem}px`; Object.assign(z, { breite: w, hoehe: h, rem }); wurzel.toggleAttribute('data-schmal', schmal); if (z.schmal !== schmal) { z.schmal = schmal; male(); } else if (z.screen === 'shot' || z.screen === 'welt') male(); }
  addEventListener('resize', passe);
  // Einzige Schleife der App, und sie arbeitet nur, solange ein Shot läuft
  UHR.takt((dt) => {
    if (z.screen === 'live') return LIVE.tick(dt, z);
    if (z.screen !== 'shot' || !c || c.fertig) return;
    c.waage.tick(dt, c.reihe.melde); if (c.waage.leer) c.reihe.schliesse(); c.lauf.tick(dt, c.waage.t); zeige();
    if (c.reihe.fertig && c.lauf.t >= c.reihe.ende) { Object.assign(c, { fertig: true, gramm: c.reihe.letzter.g, sek: Math.floor(c.k.dauer) }); male(); warteFertig(); }
  });
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => { z.ruhig = e.matches; zeigeLeiste(); male(); });
  passe();
  window.APP = { z, geh, male, TUN, SPRUNG, starte, frisch, link, kaltstart, zeigeLeiste, passe, leiste, dialog, shot: () => c, still: () => { UHR.leer(); ankunft?.(); c = null; } };
  const s = Object.keys(SPRUNG).find((k) => k === u.get('zu')); if (s) { if (u.has('t')) starte(+u.get('t')); else SPRUNG[s](); }
}
