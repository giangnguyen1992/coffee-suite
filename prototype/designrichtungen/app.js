// PROTOTYP. Hält den Zustand im Speicher und verteilt ihn an die gewählte Variante.
{
  const REIHE = ['cafe', 'messgeraet', 'verspielt'];
  const buehne = document.getElementById('buehne'), leiste = document.getElementById('leiste');
  const u = new URLSearchParams(location.search);
  const z = {
    variante: REIHE.includes(u.get('variant')) ? u.get('variant') : 'cafe',
    screen: u.get('screen') === 'shot' ? 'shot' : 'start',
    thema: u.get('theme') ?? 'auto',
    ruhig: u.has('ruhig') || matchMedia('(prefers-reduced-motion: reduce)').matches,
    tempo: 1, person: null, getraenk: null, status: 'person', t: 0,
  };
  if (u.get('status') === 'aktiv' || z.screen === 'shot') Object.assign(z, { person: 'giang', getraenk: 'capp', status: 'aktiv' });
  let shot = null, bild = null, timer = 0;
  const pause = u.has('pause');
  const starteShot = () => { shot = simuliereShot(rezept(z.person, z.getraenk).ziel); z.t = 0; };

  function fuelle() {
    buehne.dataset.status = z.status;
    buehne.dataset.person = z.person ?? '';
    buehne.dataset.getraenk = z.getraenk ?? '';
    for (const b of buehne.querySelectorAll('[data-waehle-person]')) b.setAttribute('aria-pressed', b.dataset.waehlePerson === z.person);
    for (const b of buehne.querySelectorAll('[data-waehle-getraenk]')) { b.setAttribute('aria-pressed', b.dataset.waehleGetraenk === z.getraenk); b.disabled = !z.person; }
    for (const e of buehne.querySelectorAll('[data-bei]')) e.hidden = !e.dataset.bei.split(' ').includes(z.status);
    const r = z.getraenk && rezept(z.person, z.getraenk);
    const felder = {
      person: PERSONEN.find((p) => p.id === z.person)?.name ?? '', getraenk: GETRAENKE.find((g) => g.id === z.getraenk)?.name ?? '',
      wofuer: z.person ? (z.getraenk ? `${GETRAENKE.find((g) => g.id === z.getraenk).name} für ` : 'Für ') + PERSONEN.find((p) => p.id === z.person).name : '', bohne: BOHNE.name, mahlgrad: zahl(BOHNE.mahlgrad), dosis: r ? zahl(r.dosis) : '–', ziel: r ? zahl(r.ziel, 0) : '–', temp: r ? String(r.temp) : '–',
    };
    for (const e of buehne.querySelectorAll('[data-feld]')) e.textContent = felder[e.dataset.feld];
  }
  function baue() {
    const v = VARIANTEN[z.variante];
    document.body.dataset.variante = z.variante;
    buehne.className = `buehne ${z.variante} ${z.screen}`;
    if (z.screen === 'shot') {
      if (!shot) starteShot();
      buehne.innerHTML = v.shot();
      bild = v.live(buehne, rezept(z.person, z.getraenk));
    } else { buehne.innerHTML = v.start(); bild = null; }
    fuelle(); zeigeLeiste();
  }
  function waehle(p, g) {
    clearTimeout(timer);
    shot = null;
    if (p) Object.assign(z, { person: p, getraenk: null, status: 'getraenk' });
    else {
      Object.assign(z, { getraenk: g, status: 'laedt' });
      // So lange dauert der Wechsel des aktiven Fellow-Profils an der echten Maschine
      timer = setTimeout(() => { z.status = 'aktiv'; fuelle(); }, 1400);
    }
    fuelle();
  }
  function screen(s) {
    clearTimeout(timer);
    if (s === 'shot') { if (!z.getraenk) Object.assign(z, { person: z.person ?? 'giang', getraenk: 'capp' }); z.status = 'aktiv'; if (z.screen === 'start') shot = null; }
    else if (z.screen === 'shot') Object.assign(z, { person: null, getraenk: null, status: 'person' });
    z.screen = s; baue();
  }
  function zeigeLeiste() {
    document.documentElement.toggleAttribute('data-ruhig', z.ruhig);
    if (z.thema === 'auto') delete document.documentElement.dataset.theme; else document.documentElement.dataset.theme = z.thema;
    const q = (t) => leiste.querySelector(`[data-tun=${t}]`);
    document.getElementById('name').textContent = VARIANTEN[z.variante].name;
    q('start').setAttribute('aria-pressed', z.screen === 'start');
    q('shot').setAttribute('aria-pressed', z.screen === 'shot');
    q('tempo').textContent = `Tempo ${z.tempo}×`;
    q('thema').textContent = { auto: 'Wie System', light: 'Hell', dark: 'Dunkel' }[z.thema];
    q('bewegung').textContent = z.ruhig ? 'Animation aus' : 'Animation an';
    const n = new URLSearchParams(location.search);
    n.set('variant', z.variante); n.set('screen', z.screen); n.set('theme', z.thema);
    try { history.replaceState(null, '', `?${n}`); } catch { /* file:// */ }
  }
  const drehe = (d) => { z.variante = REIHE[(REIHE.indexOf(z.variante) + d + 3) % 3]; baue(); };
  const TUN = {
    zurueck: () => drehe(-1), vor: () => drehe(1), start: () => screen('start'), shot: () => screen('shot'),
    nochmal: () => { screen('shot'); starteShot(); baue(); },
    tempo: () => { z.tempo = z.tempo === 1 ? 4 : 1; zeigeLeiste(); },
    thema: () => { z.thema = { auto: 'light', light: 'dark', dark: 'auto' }[z.thema]; zeigeLeiste(); },
    bewegung: () => { z.ruhig = !z.ruhig; zeigeLeiste(); },
  };
  addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const d = b.dataset;
    if (d.tun) TUN[d.tun]();
    else if (d.waehlePerson) waehle(d.waehlePerson);
    else if (d.waehleGetraenk) waehle(null, d.waehleGetraenk);
    else if (d.gast !== undefined) { b.classList.remove('nein'); void b.offsetWidth; b.classList.add('nein'); }
  });
  addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') drehe(-1); if (e.key === 'ArrowRight') drehe(1); if (e.key === 'h') { leiste.hidden = !leiste.hidden; passe(); } });
  function passe() {
    const platz = leiste.hidden ? 0 : leiste.offsetHeight + 16;
    const s = Math.min(innerWidth / 1280, (innerHeight - platz) / 800);
    buehne.style.transform = `translate(${(innerWidth - 1280 * s) / 2}px, ${Math.max(0, (innerHeight - platz - 800 * s) / 2)}px) scale(${s})`;
  }
  addEventListener('resize', passe);
  let vorher = performance.now();
  function takt(jetzt) {
    const dt = Math.min(0.1, (jetzt - vorher) / 1000); vorher = jetzt;
    if (z.screen === 'shot' && shot && bild) {
      if (!pause) z.t = Math.min(shot.ende, z.t + dt * z.tempo);
      const i = Math.min(shot.werte.length - 1, Math.floor(z.t * 10)), a = shot.werte[i], b = shot.werte[i + 1] ?? a, k = z.t * 10 - i;
      const m = { t: z.t, g: a.g + (b.g - a.g) * k, fluss: a.fluss + (b.fluss - a.fluss) * k };
      const fertig = z.t >= shot.stopp + 1.5;
      buehne.classList.toggle('laeuft', m.fluss > 0.12);
      buehne.classList.toggle('fertig', fertig);
      bild(shot.werte, m, { fertig, dauer: shot.stopp, uhr: Math.min(m.t, shot.stopp), ruhig: z.ruhig, jetzt });
    }
    requestAnimationFrame(takt);
  }
  baue(); passe();
  if (u.has('t')) z.t = +u.get('t');
  requestAnimationFrame(takt);
}
